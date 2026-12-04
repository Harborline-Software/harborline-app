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

/// <summary>Tests that replace the shared test fixture run alone, after the parallel tests.</summary>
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
    public async Task A_superseded_switch_in_the_same_scope_does_not_change_the_first_shell()
    {
        var held = new TaskCompletionSource<HttpStatusCode?>();
        using var install = new FixtureApi { HoldFirst = held }.Install();
        var firstShell = RenderShell();
        var secondShell = Render<Shell>();
        var first = ChooseAsync(firstShell, "Lakeside Property Trust");
        await ChooseAsync(secondShell, "Meridian Campus Group");
        held.SetResult(null);
        await first;
        Assert.Equal("Meridian Campus Group", Tenant(firstShell));
        Assert.Equal("meridian", FixtureApi.Data.Account.CurrentOrganizationId);
    }

    [Fact]
    public async Task A_superseded_switch_never_installs_its_account_over_a_newer_one()
    {
        var newer = new StartsNewerSwitch();
        using var install = new FixtureApi().Install(observer: newer);
        await FixtureApi.Data.SwitchOrganizationAsync("lakeside");
        await newer.Switch!;
        Assert.Equal("meridian", FixtureApi.Data.Account.CurrentOrganizationId);
    }

    [Fact]
    public async Task A_switch_the_API_answers_with_no_body_keeps_the_organization_and_names_the_request()
    {
        using var install = new FixtureApi { Answers = "null" }.Install();
        var shell = RenderShell();
        await ChooseAsync(shell, "Lakeside Property Trust");
        Assert.Equal("Meridian Campus Group", Tenant(shell));
        Assert.Equal("The organization was not switched: PUT /api/local-node/account/current-organization answered no body.",
            shell.Find("section[role='alert']").TextContent);
    }

    [Fact]
    public async Task A_switch_keeps_the_account_the_API_answered_with()
    {
        var account = System.Text.Json.Nodes.JsonNode.Parse(File.ReadAllText(Path.Combine(FixturesRoot(), "account.json")))!.AsObject();
        account["name"] = "Morgan Ortiz-Lee";
        account["currentOrganizationId"] = "lakeside";
        using var install = new FixtureApi { Answers = account.ToJsonString() }.Install();
        var shell = RenderShell();
        await ChooseAsync(shell, "Lakeside Property Trust");
        Assert.Equal("Lakeside Property Trust", Tenant(shell));
        Assert.Contains("Morgan Ortiz-Lee", shell.Find("[data-pane='navigation'] .happ-rail__me").TextContent, StringComparison.Ordinal);
        Assert.Equal("Morgan Ortiz-Lee", FixtureApi.Data.Account.Name);
    }

    // The API always names the current organization (a fresh session gets the first); an account that names none opens in its first, as
    // apps/react/src/blocks/blockData.ts's currentOf does: the same rail as when the account names its first organization.
    [Fact]
    public void An_account_that_names_no_current_organization_opens_in_its_first()
    {
        string[] RailWith(string? current)
        {
            using var install = new FixtureApi().Install(data => data with { Account = data.Account with
            {
                CurrentOrganizationId = current,
                Organizations = data.Account.Organizations.Select(org => org.Id == "meridian" ? org with { Workspaces = ["portfolio"] } : org).ToArray(),
            } });
            using var context = new BunitContext();
            context.Services.AddHarborlineUiAdapters();
            context.Services.AddSingleton(FixtureApi.Data);
            context.Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
            context.Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
            context.JSInterop.Mode = JSRuntimeMode.Loose;
            context.JSInterop.SetupViewport(1400);
            return context.Render<Shell>().FindAll("[data-pane='navigation'] a").Select(link => link.GetAttribute("href") ?? "").ToArray();
        }
        Assert.Equal(RailWith("meridian"), RailWith(null));
    }

    [Fact]
    public async Task A_later_switch_cancels_the_earlier_switch_request()
    {
        var held = new TaskCompletionSource<HttpStatusCode?>();
        var api = new FixtureApi { HoldFirst = held };
        using var install = api.Install();
        var shell = RenderShell();
        api.Requests.Clear();
        var first = ChooseAsync(shell, "Lakeside Property Trust");
        await ChooseAsync(shell, "Meridian Campus Group");
        held.SetResult(null);
        await first;
        Assert.Equal([true, false], api.Requests.Select(request => request.Cancellation.IsCancellationRequested));
        Assert.Equal("Meridian Campus Group", Tenant(shell));
        Assert.Empty(shell.FindAll("section[role='alert']"));
    }

    [Fact]
    public async Task Disposing_the_shell_cancels_a_pending_switch_and_it_navigates_nowhere()
    {
        var api = new FixtureApi { Hangs = true };
        using var install = api.Install();
        var shell = RenderShell();
        var navigation = Services.GetRequiredService<Microsoft.AspNetCore.Components.NavigationManager>();
        var before = navigation.Uri;
        api.Requests.Clear();
        var pending = ChooseAsync(shell, "Lakeside Property Trust");
        await shell.Instance.DisposeAsync();
        await pending.WaitAsync(TimeSpan.FromSeconds(5));
        Assert.True(Assert.Single(api.Requests).Cancellation.IsCancellationRequested);
        Assert.Equal(before, navigation.Uri);
        Assert.Equal("meridian", FixtureApi.Data.Account.CurrentOrganizationId);
    }

    private static string FixturesRoot()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Harborline.App.slnx"))) root = root.Parent;
        return Path.Combine(root!.FullName, "tests", "fixtures", "blocks");
    }

    /// <summary>
    /// When the earlier switch (Lakeside) has passed the latest-switch check, a newer switch (Meridian) from the same scope starts and
    /// gets up to 300 ms to install before the earlier one does. Unguarded, it installs first and the earlier one overwrites it.
    /// </summary>
    private sealed class StartsNewerSwitch : IAccountInstallObserver
    {
        public Task<NavRailAccount>? Switch { get; private set; }

        public void Installing(NavRailAccount account)
        {
            if (Switch is not null) return;
            Switch = Task.Run(() => FixtureApi.Data.SwitchOrganizationAsync("meridian"));
            Switch.Wait(TimeSpan.FromMilliseconds(300));
        }
    }

    private IRenderedComponent<Shell> RenderShell()
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1400);
        return Render<Shell>();
    }

    private static async Task ChooseAsync(IRenderedComponent<Shell> shell, string organization)
    {
        shell.Find("[data-pane='navigation'] .happ-rail__me button").Click();
        var input = shell.FindAll(".happ-rail__orgs label").Single(option => option.TextContent.Contains(organization, StringComparison.Ordinal)).QuerySelector("input")!;
        if (input.HasAttribute("checked")) await input.ClickAsync(new MouseEventArgs());
        else await input.ChangeAsync(true);
    }

    private static string Tenant(IRenderedComponent<Shell> shell) => shell.Find("[data-pane='navigation'] .happ-rail__tenant").TextContent.Trim();
}
