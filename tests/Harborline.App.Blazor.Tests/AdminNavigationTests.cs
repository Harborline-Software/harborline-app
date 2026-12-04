using System.Net;
using System.Text;

using Bunit;

using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Harborline.UIAdapters.Blazor.Browser;

using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

/// <summary>
/// The Authorization Admin page is gated like the configuration pages: it exists only when the active navigation offers
/// <c>admin-authorization</c>. A loaded declaration offers it only by listing it; with no declaration the built-in navigation
/// offers it. The Blazor twin of apps/react/src/__tests__/adminNavigation.test.tsx.
/// </summary>
public sealed class AdminNavigationTests : BunitContext
{
    private const string NotConfigured = """{"configured":false,"pack":null}""";
    private static readonly string[] AdminReads =
        ["/api/local-node/authorization/capability-definitions", "/api/local-node/authorization/standing-catalogue"];

    private static string Fixture(string name)
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Harborline.App.slnx"))) root = root.Parent;
        return File.ReadAllText(Path.Combine(root!.FullName, "tests/fixtures", name));
    }

    private IRenderedComponent<Shell> Mount(Handler handler, string address)
    {
        var http = new HttpClient(handler) { BaseAddress = new Uri("http://127.0.0.1:7322/") };
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IMediaQueryObserver>(new Media());
        Services.AddSingleton<IAuthorizationAdminClient>(new HttpAuthorizationAdminClient(http));
        Services.AddSingleton<IPackNavigationClient>(new HttpPackNavigationClient(http));
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1400);
        Services.GetRequiredService<Microsoft.AspNetCore.Components.NavigationManager>().NavigateTo(address);
        return Render<Shell>();
    }

    private static bool SentAdminRead(Handler handler) => handler.Paths.Any(AdminReads.Contains);

    [Fact]
    public void A_direct_visit_to_the_admin_address_sends_no_admin_request_when_the_declaration_does_not_list_it()
    {
        var handler = new Handler(Fixture("configuration-navigation-without-operate.json")) { HoldNavigation = new TaskCompletionSource() };
        var result = Mount(handler, "http://localhost/admin-authorization");

        // The declaration is still loading: the page has not mounted, so it has sent nothing.
        Assert.Equal("true", result.Find("[data-pane='main'] .happ-page").GetAttribute("aria-busy"));
        Assert.False(SentAdminRead(handler));
        handler.HoldNavigation.SetResult();
        result.WaitForAssertion(() => Assert.Contains("Not found", result.Markup, StringComparison.Ordinal));
        Assert.False(SentAdminRead(handler));
    }

    [Fact]
    public void A_direct_visit_to_the_admin_address_mounts_the_page_when_the_declaration_lists_it()
    {
        var handler = new Handler(Fixture("admin-navigation.json"));
        var result = Mount(handler, "http://localhost/admin-authorization");

        result.WaitForAssertion(() => Assert.Contains("/api/local-node/authorization/capability-definitions", handler.Paths));
        Assert.DoesNotContain("Not found", result.Markup, StringComparison.Ordinal);
    }

    [Fact]
    public void With_no_declaration_the_built_in_navigation_still_offers_the_admin_page()
    {
        var handler = new Handler(NotConfigured);
        var result = Mount(handler, "http://localhost/admin-authorization");

        result.WaitForAssertion(() => Assert.Contains("/api/local-node/authorization/capability-definitions", handler.Paths));
        Assert.DoesNotContain("Not found", result.Markup, StringComparison.Ordinal);
        Assert.Contains("Admin settings", MenuItems(result));
        Assert.Contains("Organization", SettingsGroups(result));
    }

    [Fact]
    public void The_admin_settings_link_is_absent_when_the_declaration_does_not_list_the_admin_page()
    {
        var result = Mount(new Handler(Fixture("configuration-navigation-without-operate.json")), "http://localhost/");
        result.WaitForAssertion(() => Assert.Contains("Holders", result.Markup, StringComparison.Ordinal));

        Assert.DoesNotContain("Admin settings", MenuItems(result));
        Assert.Equal(["You", "Workspace", "Help"], SettingsGroups(result));
        Assert.DoesNotContain("/admin-authorization", result.Markup, StringComparison.Ordinal);
    }

    [Fact]
    public void The_admin_settings_link_is_present_when_the_declaration_lists_the_admin_page()
    {
        var result = Mount(new Handler(Fixture("admin-navigation.json")), "http://localhost/");
        result.WaitForAssertion(() => Assert.Contains("Holders", result.Markup, StringComparison.Ordinal));

        Assert.Contains("Admin settings", MenuItems(result));
        Assert.Equal(["You", "Workspace", "Help", "Organization"], SettingsGroups(result));
        Assert.Equal("/admin-authorization", result.FindAll("[data-pane='navigation'] a").Single(link => link.TextContent == "Admin settings").GetAttribute("href"));
    }

    private static string[] MenuItems(IRenderedComponent<Shell> result)
    {
        result.Find(".happ-rail__me button.hl-user-menu__trigger").Click();
        var items = result.FindAll("[role=dialog][aria-label='Account'] .hl-user-menu__item > span > span").Select(item => item.TextContent).ToArray();
        result.Find(".happ-rail__me button.hl-user-menu__trigger").Click();
        return items;
    }

    // Opens Settings and reads its section groups; leaves the shell on /settings/profile.
    private static string[] SettingsGroups(IRenderedComponent<Shell> result)
    {
        result.InvokeAsync(() => result.Instance.OpenSettingsByKey()).GetAwaiter().GetResult();
        return result.WaitForElements("[data-pane='navigation'] [role=group]").Select(group => group.GetAttribute("aria-label")!).ToArray();
    }

    private sealed class Handler(string navigation) : HttpMessageHandler
    {
        public List<string> Paths { get; } = [];

        /// <summary>While set, the navigation declaration is held until the test completes it.</summary>
        public TaskCompletionSource? HoldNavigation { get; set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var path = request.RequestUri!.AbsolutePath;
            lock (Paths) Paths.Add(path);
            if (HoldNavigation is { } hold && path.EndsWith("/navigation/workspaces", StringComparison.Ordinal)) await hold.Task;
            var body = path.EndsWith("/navigation/workspaces", StringComparison.Ordinal) ? navigation : "[]";
            return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        }
    }

    private sealed class Media : IMediaQueryObserver
    {
        public ValueTask<IMediaQuerySubscription> ObserveAsync(string query, Func<MediaQueryChange, ValueTask> changed, CancellationToken cancellationToken = default)
            => new(new Subscription(query));

        private sealed class Subscription(string query) : IMediaQuerySubscription
        {
            public string Query => query;
            public bool Matches => !query.Contains("max-width", StringComparison.Ordinal);
            public ValueTask DisposeAsync() => ValueTask.CompletedTask;
        }
    }
}
