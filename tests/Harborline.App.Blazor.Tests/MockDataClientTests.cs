using System.Net;
using Harborline.App.Blazor.ReferenceHost.Blocks;

namespace Harborline.App.Blazor.Tests;

/// <summary>
/// The app reads its pages, the settings catalogue and the account from the API mock node (harborline-api #538's routes), and switches
/// organization there. Expected values are literals from the routes and tests/fixtures/blocks. Mirrors
/// apps/react/src/blocks/blockData.test.ts.
/// </summary>
public sealed class MockDataClientTests
{
    [Fact]
    public async Task Reads_every_page_the_app_draws_the_settings_catalogue_and_the_account_from_the_API()
    {
        var api = new FixtureApi();
        var data = await api.Client().ReadAsync();
        Assert.Equal([
            "http://node.test/api/local-node/account",
            "http://node.test/api/local-node/pages/banner",
            "http://node.test/api/local-node/pages/empty-pane",
            "http://node.test/api/local-node/pages/end-panel",
            "http://node.test/api/local-node/pages/end-sidebar",
            "http://node.test/api/local-node/pages/navigation",
            "http://node.test/api/local-node/pages/not-found",
            "http://node.test/api/local-node/pages/settings",
            "http://node.test/api/local-node/pages/settings-navigation",
            "http://node.test/api/local-node/pages/settings.profile",
            "http://node.test/api/local-node/pages/settings.section",
            "http://node.test/api/local-node/pages/todo.list",
            "http://node.test/api/local-node/pages/todo.record",
        ], api.Requests.Select(request => request.Url).Order(StringComparer.Ordinal));
        Assert.Equal("Tasks", data.Pages["todo.list"].Many);
        Assert.Equal(5, data.Pages["todo.list"].Records.Count);
        Assert.Equal(["back", "surfaces"], data.Pages["end-sidebar"].Blocks.Select(block => block.Id));
        Assert.Equal("Settings", data.Settings.Label);
        Assert.Null(data.Settings.Footer);
        Assert.Equal("Morgan Ortiz", data.Account.Name);
        Assert.Equal("meridian", data.Account.CurrentOrganizationId);
    }

    [Fact]
    public async Task Switches_organization_through_the_API_and_answers_with_the_account_it_set()
    {
        var api = new FixtureApi();
        var account = await api.Client().SwitchOrganizationAsync("lakeside");
        var request = Assert.Single(api.Requests);
        Assert.Equal(("PUT", "http://node.test/api/local-node/account/current-organization", """{"organizationId":"lakeside"}"""), (request.Method, request.Url, request.Body));
        Assert.Equal("lakeside", account.CurrentOrganizationId);
    }

    [Fact]
    public async Task Refuses_a_page_the_API_does_not_serve_naming_it()
    {
        var client = new HttpMockDataClient(new HttpClient(new MissingEndSidebar()) { BaseAddress = new Uri("http://node.test/") });
        var error = await Assert.ThrowsAsync<HttpRequestException>(() => client.ReadAsync());
        Assert.Equal("GET /api/local-node/pages/end-sidebar answered 404", error.Message);
    }

    [Fact]
    public async Task Names_the_request_when_the_API_cannot_be_reached()
    {
        var error = await Assert.ThrowsAsync<HttpRequestException>(() => new FixtureApi { Unreachable = true }.Client().SwitchOrganizationAsync("lakeside"));
        Assert.Equal("PUT /api/local-node/account/current-organization failed: No connection could be made", error.Message);
    }

    [Fact]
    public async Task Names_the_request_when_the_API_does_not_answer_in_time()
    {
        var client = new FixtureApi { Hangs = true, Timeout = TimeSpan.FromMilliseconds(50) }.Client();
        var error = await Assert.ThrowsAsync<HttpRequestException>(() => client.SwitchOrganizationAsync("lakeside"));
        Assert.StartsWith("PUT /api/local-node/account/current-organization failed: The request was canceled due to the configured HttpClient.Timeout", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_cancelled_request_stays_a_cancellation()
    {
        using var cancel = new CancellationTokenSource(TimeSpan.FromMilliseconds(50));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => new FixtureApi { Hangs = true }.Client().SwitchOrganizationAsync("lakeside", cancel.Token));
    }

    private sealed class MissingEndSidebar : DelegatingHandler
    {
        public MissingEndSidebar() : base(new FixtureApi()) { }
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            request.RequestUri!.AbsolutePath.EndsWith("/pages/end-sidebar", StringComparison.Ordinal)
                ? Task.FromResult(new HttpResponseMessage(HttpStatusCode.NotFound))
                : base.SendAsync(request, cancellationToken);
    }
}
