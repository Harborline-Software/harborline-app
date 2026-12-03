using System.Net;
using Bunit;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

/// <summary>It reinstalls the process-wide BlockData, so it runs alone, after the parallel tests.</summary>
[CollectionDefinition(nameof(BlockDataInstall), DisableParallelization = true)]
public sealed class BlockDataInstall;

/// <summary>
/// The shell opens in the organization the API names as current; a switch draws the one the API set, or keeps the current one and says
/// why. Mirrors apps/react/src/__tests__/avatar.test.tsx.
/// </summary>
[Collection(nameof(BlockDataInstall))]
public sealed class CurrentOrganizationTests : BunitContext
{
    [Fact]
    public void The_shell_opens_in_the_organization_the_API_names_as_current()
    {
        using var install = new FixtureApi().Install(data => data with { Account = data.Account with { CurrentOrganizationId = "lakeside" } });
        Assert.Equal("Lakeside Property Trust", Tenant(RenderShell()));
    }

    [Fact]
    public async Task A_switch_draws_the_organization_the_API_set_and_a_reload_opens_in_it()
    {
        var api = new FixtureApi { Sets = "meridian" };
        using var install = api.Install(data => data with { Account = data.Account with { CurrentOrganizationId = "lakeside" } });
        var shell = RenderShell();
        await ChooseAsync(shell, "Meridian Campus Group");
        Assert.Equal("Meridian Campus Group", Tenant(shell));
        api.Requests.Clear();
        await ChooseAsync(shell, "Lakeside Property Trust");
        Assert.Equal("""{"organizationId":"lakeside"}""", Assert.Single(api.Requests).Body);
        Assert.Equal("Meridian Campus Group", Tenant(shell));
        Assert.Equal("Meridian Campus Group", Tenant(Render<Shell>()));
    }

    [Fact]
    public async Task A_reload_after_a_switch_opens_in_the_organization_the_API_set()
    {
        using var install = new FixtureApi().Install();
        await ChooseAsync(RenderShell(), "Lakeside Property Trust");
        Assert.Equal("Lakeside Property Trust", Tenant(Render<Shell>()));
    }

    [Fact]
    public async Task A_switch_the_API_refuses_keeps_the_organization_and_says_why()
    {
        using var install = new FixtureApi { SwitchStatus = HttpStatusCode.InternalServerError }.Install();
        var shell = RenderShell();
        await ChooseAsync(shell, "Lakeside Property Trust");
        Assert.Equal("Meridian Campus Group", Tenant(shell));
        Assert.Equal("""<section role="alert"><p>The organization was not switched: PUT /api/local-node/account/current-organization answered 500.</p></section>""",
            shell.Find("section[role='alert']").OuterHtml);
    }

    [Fact]
    public async Task A_switch_that_cannot_reach_the_API_keeps_the_organization_and_says_why()
    {
        using var install = new FixtureApi { Unreachable = true }.Install();
        var shell = RenderShell();
        await ChooseAsync(shell, "Lakeside Property Trust");
        Assert.Equal("Meridian Campus Group", Tenant(shell));
        Assert.Equal("The organization was not switched: PUT /api/local-node/account/current-organization failed: No connection could be made.",
            shell.Find("section[role='alert']").TextContent);
    }

    [Fact]
    public async Task A_switch_the_API_never_answers_keeps_the_organization_and_says_why()
    {
        using var install = new FixtureApi { Hangs = true, Timeout = TimeSpan.FromMilliseconds(50) }.Install();
        var shell = RenderShell();
        await ChooseAsync(shell, "Lakeside Property Trust");
        Assert.Equal("Meridian Campus Group", Tenant(shell));
        Assert.StartsWith("The organization was not switched: PUT /api/local-node/account/current-organization failed: The request was canceled due to the configured HttpClient.Timeout",
            shell.Find("section[role='alert']").TextContent, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_late_answer_to_an_earlier_switch_does_not_undo_the_later_one()
    {
        var held = new TaskCompletionSource<HttpStatusCode?>();
        using var install = new FixtureApi { HoldFirst = held }.Install();
        var shell = RenderShell();
        var first = ChooseAsync(shell, "Lakeside Property Trust");
        await ChooseAsync(shell, "Meridian Campus Group");
        held.SetResult(null);
        await first;
        Assert.Equal("Meridian Campus Group", Tenant(shell));
        Assert.Equal("Meridian Campus Group", Tenant(Render<Shell>()));
    }

    [Fact]
    public async Task A_late_failure_of_an_earlier_switch_draws_no_alert()
    {
        var held = new TaskCompletionSource<HttpStatusCode?>();
        using var install = new FixtureApi { HoldFirst = held }.Install();
        var shell = RenderShell();
        var first = ChooseAsync(shell, "Lakeside Property Trust");
        await ChooseAsync(shell, "Meridian Campus Group");
        held.SetResult(HttpStatusCode.InternalServerError);
        await first;
        Assert.Equal("Meridian Campus Group", Tenant(shell));
        Assert.Empty(shell.FindAll("section[role='alert']"));
    }

    [Fact]
    public async Task A_superseded_switch_never_installs_its_account_over_a_newer_one()
    {
        var newer = new StartsNewerSwitch();
        using var install = new FixtureApi().Install(observer: newer);
        await BlockData.SwitchOrganizationAsync("lakeside");
        await newer.Switch!;
        Assert.Equal("meridian", BlockData.Account.CurrentOrganizationId);
    }

    /// <summary>
    /// When the earlier switch (Lakeside) has passed the latest-switch check, a newer switch (Meridian) from another circuit starts and
    /// gets up to 300 ms to install before the earlier one does. Unguarded, it installs first and the earlier one overwrites it.
    /// </summary>
    private sealed class StartsNewerSwitch : IAccountInstallObserver
    {
        public Task<NavRailAccount>? Switch { get; private set; }

        public void Installing(NavRailAccount account)
        {
            if (Switch is not null) return;
            Switch = Task.Run(() => BlockData.SwitchOrganizationAsync("meridian"));
            Switch.Wait(TimeSpan.FromMilliseconds(300));
        }
    }

    private IRenderedComponent<Shell> RenderShell()
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1400);
        return Render<Shell>();
    }

    private static async Task ChooseAsync(IRenderedComponent<Shell> shell, string organization)
    {
        shell.Find("[data-pane='navigation'] .happ-rail__me").Click();
        await shell.FindAll("[role='menuitemradio']").Single(option => option.TextContent == organization).ClickAsync(new MouseEventArgs());
    }

    private static string Tenant(IRenderedComponent<Shell> shell) => shell.Find("[data-pane='navigation'] .happ-rail__tenant").TextContent.Trim();
}
