using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;
using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Text.Json.Nodes;
using Harborline.App.Blazor.ReferenceHost.Blocks;

namespace Harborline.App.Blazor.Tests;

/// <summary>
/// Test-only stand-in for the API mock node's block data routes (harborline-api apps/local-node-host/MockData), serving
/// tests/fixtures/blocks: pages/&lt;id&gt;.json, the settings catalogue as pages/settings.json, and account.json. The account answers
/// with the first organization current, as the node does for a fresh session; a switch answers with the one it set (Sets: another one,
/// whatever was asked), or with SwitchStatus, or never arrives (Unreachable). HoldFirst holds the first switch's answer until the test
/// sets it: null answers as usual, a status answers with that failure. Hangs: a switch never answers (until it is cancelled). Timeout: the
/// client's timeout. Answers: a switch answers 200 with this JSON as it is ("null": no body); AccountAnswers: the account read does. Every request is recorded with the token it
/// was sent with. Mirrors
/// apps/react/src/test-fixture-api.ts.
/// </summary>
public sealed class FixtureApi : HttpMessageHandler
{
    public sealed record Request(string Method, string Url, string? Body, CancellationToken Cancellation = default);
    public ConcurrentQueue<Request> Requests { get; } = new();
    public string? Sets { get; init; }
    public HttpStatusCode? SwitchStatus { get; init; }
    public bool Unreachable { get; init; }
    public TaskCompletionSource<HttpStatusCode?>? HoldFirst { get; init; }
    public bool Hangs { get; init; }
    public TimeSpan? Timeout { get; init; }
    public string? Answers { get; init; }
    public string? AccountAnswers { get; init; }
    private int switches;

    /// <summary>The client the tests' BlockData is installed from; its API records what the shell sends.</summary>
    public static FixtureApi Shared { get; } = new();

    /// <summary>The production client over this API.</summary>
    public HttpMockDataClient Client()
    {
        var http = new HttpClient(this, disposeHandler: false) { BaseAddress = new Uri("http://node.test/") };
        if (Timeout is { } timeout) http.Timeout = timeout;
        return new(http);
    }

    // The shell's pages, settings catalogue and account come from the API mock node; the tests install them from the fixtures through
    // the production client before any test runs.
    [ModuleInitializer]
    internal static void InstallBlockData()
    {
        var client = Shared.Client();
        BlockData.Install(client.ReadAsync().GetAwaiter().GetResult(), new OrganizationSwitcher(client, new NoAccountInstallObserver()));
    }

    /// <summary>
    /// Installs BlockData from this API for one test; disposing puts the shared install back. A switch changes the process-wide
    /// account, so a test that switches uses this and its class joins the BlockDataInstall collection.
    /// </summary>
    public IDisposable Install(Func<BlockDataSet, BlockDataSet>? change = null, IAccountInstallObserver? observer = null)
    {
        var client = Client();
        var data = client.ReadAsync().GetAwaiter().GetResult();
        BlockData.Install(change is null ? data : change(data), new OrganizationSwitcher(client, observer ?? new NoAccountInstallObserver()));
        return new Restore();
    }

    private sealed class Restore : IDisposable
    {
        public void Dispose() => InstallBlockData();
    }

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var body = request.Content is null ? null : await request.Content.ReadAsStringAsync(cancellationToken);
        var url = request.RequestUri!.AbsoluteUri;
        Requests.Enqueue(new(request.Method.Method, url, body, cancellationToken));
        var path = request.RequestUri.AbsolutePath["/api/local-node/".Length..];
        var account = JsonNode.Parse(Fixture("account")!)!.AsObject();
        var organizations = account["organizations"]!.AsArray().Select(org => (string)org!["id"]!).ToArray();
        if (request.Method == HttpMethod.Get && path == "account" && AccountAnswers is not null)
            return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(AccountAnswers, System.Text.Encoding.UTF8, "application/json") };
        if (request.Method == HttpMethod.Get && path == "account")
            return Json(HttpStatusCode.OK, With(account, organizations[0]));
        if (request.Method == HttpMethod.Put && path == "account/current-organization")
        {
            if (Unreachable) throw new HttpRequestException("No connection could be made");
            if (Hangs) await Task.Delay(System.Threading.Timeout.Infinite, cancellationToken);
            if (HoldFirst is not null && Interlocked.Increment(ref switches) == 1 && await HoldFirst.Task is { } held)
                return Json(held, new JsonObject { ["code"] = "mock-data.unavailable" });
            if (Answers is not null) return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(Answers, System.Text.Encoding.UTF8, "application/json") };
            if (SwitchStatus is { } status) return Json(status, new JsonObject { ["code"] = "mock-data.unavailable" });
            var id = Sets ?? (body is null ? null : (string?)JsonNode.Parse(body)?["organizationId"]);
            return organizations.Contains(id) ? Json(HttpStatusCode.OK, With(account, id!)) : Json(HttpStatusCode.NotFound, new JsonObject { ["code"] = "mock-data.organization.not_found" });
        }
        var page = request.Method == HttpMethod.Get && path.StartsWith("pages/", StringComparison.Ordinal) ? Fixture($"pages/{Uri.UnescapeDataString(path["pages/".Length..])}") : null;
        return page is null
            ? Json(HttpStatusCode.NotFound, new JsonObject { ["code"] = "mock-data.page.not_found" })
            : new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(page, System.Text.Encoding.UTF8, "application/json") };
    }

    private static JsonObject With(JsonObject account, string organizationId)
    {
        account["currentOrganizationId"] = organizationId;
        return account;
    }

    private static HttpResponseMessage Json(HttpStatusCode status, JsonNode body) => new(status) { Content = JsonContent.Create(body) };

    private static string? Fixture(string name)
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Harborline.App.slnx"))) root = root.Parent;
        var file = Path.Combine(root!.FullName, "tests/fixtures/blocks", $"{name}.json");
        return File.Exists(file) ? File.ReadAllText(file) : null;
    }
}
