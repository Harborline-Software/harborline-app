using Bunit;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

/// <summary>
/// The app reads its pages, settings catalogue and account from the API mock node when it boots, not before the host starts: the platform
/// loading state while the read is pending, the alert naming the request when it fails (the host stays up, and a reload reads again), and
/// the shell once the data is installed. apps/react/src/__tests__/main.test.tsx asserts the same two screens. They are not a shared
/// snapshot: the platform's Blazor adapters add an empty style attribute to both and leave data-hl-tone off the empty state's text, where
/// the React adapters do not, so the tests assert what the app sets (component, role, label, title, description) in both lanes.
/// </summary>
[Collection(nameof(BlockDataInstall))]
public sealed class BootTests : BunitContext
{
    [Fact]
    public void A_pending_read_draws_the_loading_state()
    {
        var status = RenderBoot(new PendingClient()).Find("[role='status']");
        Assert.Equal("Loading the app’s pages", status.GetAttribute("aria-label"));
        Assert.True(status.ClassList.Contains("hl-loading-state") && status.ClassList.Contains("hl-loading-state--page"));
        Assert.Equal("Loading the app’s pages", status.TextContent.Trim());
    }

    [Fact]
    public void A_failed_read_draws_the_alert_naming_the_request()
    {
        var boot = RenderBoot(new FixtureApi { AccountAnswers = "null" }.Client());
        boot.WaitForAssertion(() => Assert.NotNull(boot.Find("[role='alert']")));
        var alert = boot.Find("[role='alert']");
        Assert.True(alert.ClassList.Contains("hl-empty-state") && alert.ClassList.Contains("hl-empty-state--informational"));
        Assert.Equal("The app could not load its pages", alert.QuerySelector(".hl-empty-state__title")!.TextContent.Trim());
        Assert.Equal("GET /api/local-node/account answered no body. Start the API node in mock mode, then reload.",
            alert.QuerySelector(".hl-empty-state__description")!.TextContent.Trim());
    }

    [Fact]
    public void A_reload_after_a_failed_read_reads_again_and_draws_the_shell()
    {
        using var restore = new FixtureApi().Install();
        var client = new FailsFirst(new FixtureApi().Client());
        Services.AddSingleton<IMockDataClient>(client);
        AddShellServices();
        var failed = Render<Boot>();
        failed.WaitForAssertion(() => Assert.Single(failed.FindAll("[role='alert']")));
        var reload = Render<Boot>();
        reload.WaitForAssertion(() => Assert.NotNull(reload.Find("[data-pane='navigation'] .happ-rail__tenant")));
        Assert.Equal(2, client.Reads);
    }

    private IRenderedComponent<Boot> RenderBoot(IMockDataClient client)
    {
        Services.AddSingleton(client);
        AddShellServices();
        return Render<Boot>();
    }

    private void AddShellServices()
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAccountInstallObserver, NoAccountInstallObserver>();
        Services.AddSingleton<BlockDataBoot>();
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1400);
    }

    private sealed class PendingClient : IMockDataClient
    {
        public Task<BlockDataSet> ReadAsync(CancellationToken cancellationToken = default) => new TaskCompletionSource<BlockDataSet>().Task;
        public Task<NavRailAccount> SwitchOrganizationAsync(string organizationId, CancellationToken cancellationToken = default) =>
            new TaskCompletionSource<NavRailAccount>().Task;
    }

    /// <summary>The first read fails as an unreachable API does; later reads go to the fixture API.</summary>
    private sealed class FailsFirst(IMockDataClient inner) : IMockDataClient
    {
        public int Reads { get; private set; }
        public Task<BlockDataSet> ReadAsync(CancellationToken cancellationToken = default) =>
            ++Reads == 1 ? Task.FromException<BlockDataSet>(new HttpRequestException("GET /api/local-node/account failed: No connection could be made")) : inner.ReadAsync(cancellationToken);
        public Task<NavRailAccount> SwitchOrganizationAsync(string organizationId, CancellationToken cancellationToken = default) =>
            inner.SwitchOrganizationAsync(organizationId, cancellationToken);
    }
}
