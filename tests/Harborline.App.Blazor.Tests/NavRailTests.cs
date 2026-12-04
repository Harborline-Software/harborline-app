using AngleSharp.Dom;
using Bunit;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Harborline.UIAdapters.Blazor.Shell;
using Microsoft.AspNetCore.Components;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

/// <summary>The Navigation pane is one nav.rail block. The snapshot is shared with the React lane (NavRail.test.tsx).</summary>
[Collection(nameof(BlockDataInstall))]
public sealed class NavRailTests : BunitContext
{
    private static readonly NavRailAccount Account = new("Morgan Ortiz", "Facilities manager", "MO", "0.1.0-preview.1",
        [new("meridian", "Meridian Campus Group", "MC"), new("lakeside", "Lakeside Property Trust", "LP", ["portfolio"])]);

    private static NavRailModel Model(NavRailAccount? account = null, EventCallback<bool> labelsChanged = default) =>
        new(account ?? Account, "meridian", [new("assets", "Assets"), new("tasks", "Tasks")], "tasks", true,
            EventCallback<string>.Empty, EventCallback<string>.Empty, labelsChanged, Admin: true);

    private IRenderedComponent<CascadingValue<NavRailModel>> RenderRail(NavRailModel model)
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        return Render<CascadingValue<NavRailModel>>(p => p.Add(x => x.Value, model)
            .AddChildContent<BlockRegistry>(registry => registry.Add(x => x.Page, FixtureApi.Data.Navigation)));
    }

    [Fact]
    public void The_rail_switch_renders_in_a_platform_Tooltip() =>
        Assert.NotNull(RenderRail(Model()).Find(".hl-tooltip__trigger button[aria-label='Navigation']"));

    private static string Fixture(string name)
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Harborline.App.slnx"))) root = root.Parent;
        return File.ReadAllText(Path.Combine(root!.FullName, "tests/fixtures", name));
    }

    [Fact]
    public void Emits_the_shared_nav_bar_account_markup()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        var bar = Render<CascadingValue<NavRailModel>>(p => p.Add(x => x.Value, Model())
            .AddChildContent<NavBar>(b => b.Add(x => x.Bind, ["query", "banner.you"])));
        bar.Find(".happ-topme").MarkupMatches(ParityFixture.Read("nav-bar.html"));
    }

    [Fact]
    public void Emits_the_shared_closed_nav_rail_markup()
    {
        var rail = RenderRail(Model());
        var block = rail.Find("[data-block-kind='nav.rail']");
        block.MarkupMatches(Fixture("nav-rail.html"));
    }

    [Fact]
    public void The_role_line_uses_logical_margins_and_truncates()
    {
        Assert.Contains("margin-block: -15px 5px", BlockData.RailCss, StringComparison.Ordinal);
        Assert.Contains("margin-inline: 50px 8px", BlockData.RailCss, StringComparison.Ordinal);
        Assert.Contains("text-overflow: ellipsis", BlockData.RailCss.Split("::after")[1].Split('}')[0], StringComparison.Ordinal);
    }

    // The same literal account-menu outline is asserted in the React lane.
    private static string[] MenuOutline(IElement menu) =>
        new[] { $"who: {menu.QuerySelector("header")!.TextContent}" }.Concat(menu.QuerySelector(".hl-user-menu__items")!.Children.Select(child =>
            child.TagName == "HR" ? "—"
            : child.QuerySelector("[role=radiogroup]") is not null
                ? $"Organization: {string.Join(", ", child.QuerySelectorAll("label").Select(label => label.QuerySelector("span")!.TextContent + (label.QuerySelector("input")!.HasAttribute("checked") ? " (current)" : "")))}"
                : child.QuerySelector("button > span > span")!.TextContent)).ToArray();

    [Fact]
    public void Emits_the_shared_account_menu_contract()
    {
        var rail = RenderRail(Model());
        rail.Find(".happ-rail__me button.hl-user-menu__trigger").Click();
        Assert.Equal([
            "who: Morgan OrtizFacilities manager · Meridian Campus Group", "Online", "—",
            "Organization: Meridian Campus Group (current), Lakeside Property Trust", "—",
            "Your profile", "Settings", "Admin settings", "Help and keyboard shortcuts", "About", "—", "Sign out",
        ], MenuOutline(rail.Find("[role=dialog][aria-label=Account]")));
    }

    [Fact]
    public void The_organization_section_shows_only_with_two_or_more_organizations()
    {
        var rail = RenderRail(Model(Account with { Organizations = [Account.Organizations[0]] }));
        rail.Find(".happ-rail__me button.hl-user-menu__trigger").Click();
        Assert.Equal([
            "who: Morgan OrtizFacilities manager · Meridian Campus Group", "Online", "—",
            "Your profile", "Settings", "Admin settings", "Help and keyboard shortcuts", "About", "—", "Sign out",
        ], MenuOutline(rail.Find("[role=menu][aria-label=Account]")));
        Assert.Empty(rail.FindAll("[role=group]"));
    }

    [Fact]
    public void The_rail_toggle_hides_labels_and_Escape_closes_the_menu()
    {
        bool? labels = null;
        var rail = RenderRail(Model(labelsChanged: EventCallback.Factory.Create<bool>(this, value => labels = value)));
        rail.Find("button[aria-label=Navigation][aria-pressed=true]").Click();
        Assert.False(labels);
        rail.Find(".happ-rail__me button.hl-user-menu__trigger").Click();
        rail.Find("[role=dialog]").KeyDown(new Microsoft.AspNetCore.Components.Web.KeyboardEventArgs { Key = "Escape" });
        Assert.Empty(rail.FindAll("[role=dialog]"));
        Assert.Equal("false", rail.Find(".happ-rail__me button.hl-user-menu__trigger").GetAttribute("aria-expanded"));
    }

    // P4: the account menu closes on Escape from its trigger, on a click outside it, and when the address changes, as in React.
    [Fact]
    public async Task Escape_tolerates_a_disconnected_account_focus_bridge()
    {
        var module = JSInterop.SetupModule("./block-focus.js");
        module.SetupVoid("focusWithin", _ => true).SetException(new Microsoft.JSInterop.JSDisconnectedException("disconnected"));
        var rail = RenderRail(Model());
        rail.Find(".happ-rail__me button.hl-user-menu__trigger").Click();
        await rail.Find("[role=dialog]").KeyDownAsync(new Microsoft.AspNetCore.Components.Web.KeyboardEventArgs { Key = "Escape" });
        Assert.Empty(rail.FindAll("[role=dialog]"));
    }

    [Fact]
    public void Escape_on_the_trigger_closes_the_account_menu()
    {
        var module = JSInterop.SetupModule("./block-focus.js");
        module.Mode = JSRuntimeMode.Loose;
        var rail = RenderRail(Model());
        rail.Find(".happ-rail__me button.hl-user-menu__trigger").Click();
        rail.Find(".happ-rail__me button.hl-user-menu__trigger").KeyDown(new Microsoft.AspNetCore.Components.Web.KeyboardEventArgs { Key = "Escape" });
        Assert.Empty(rail.FindAll("[role=dialog]"));
        Assert.Equal("false", rail.Find(".happ-rail__me button.hl-user-menu__trigger").GetAttribute("aria-expanded"));
        var focus = Assert.Single(module.Invocations, call => call.Identifier == "focusWithin");
        Assert.Equal("[data-account='rail']", focus.Arguments[0]);
    }

    [Fact]
    public async Task A_click_outside_closes_the_account_menu()
    {
        var rail = RenderRail(Model());
        rail.Find(".happ-rail__me button.hl-user-menu__trigger").Click();
        await rail.InvokeAsync(() => rail.FindComponent<HarborlineUserMenu>().Instance.OnOutsidePointer());
        Assert.Empty(rail.FindAll("[role=dialog]"));
    }

    [Fact]
    public void An_address_change_closes_the_account_menu()
    {
        var rail = RenderRail(Model());
        rail.Find(".happ-rail__me button.hl-user-menu__trigger").Click();
        Services.GetRequiredService<NavigationManager>().NavigateTo("/assets");
        rail.WaitForAssertion(() => Assert.Empty(rail.FindAll("[role=dialog]")));
    }

    private IRenderedComponent<Shell> RenderShell(string? address = null)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1280);
        if (address is not null) Services.GetRequiredService<NavigationManager>().NavigateTo(address);
        return Render<Shell>();
    }

    private static string[] Links(IRenderedComponent<Shell> shell) =>
        shell.FindAll("[data-pane='navigation'] a").Select(link => link.TextContent).ToArray();

    [Fact]
    public void The_Navigation_pane_is_one_nav_rail_block_with_tenant_search_flat_destinations_and_account()
    {
        var shell = RenderShell();
        var rail = shell.Find("[data-pane='navigation']");
        Assert.Equal(["nav.rail"], rail.QuerySelectorAll("[data-block-kind]").Select(block => block.GetAttribute("data-block-kind")));
        Assert.Equal("Meridian Campus Group", rail.QuerySelector(".happ-rail__tenant")!.TextContent);
        Assert.Equal(["happ-rail__top", "happ-rail__search", "happ-rail__items", "happ-rail__you"], rail.QuerySelector("nav")!.Children.Select(part => part.ClassName));
        Assert.Equal(["Home", "Assets", "Run report", "Tasks"], Links(shell));
        Assert.Equal("SearchCtrl K", rail.QuerySelector("button[aria-label=Search]")!.TextContent);
        Assert.NotNull(rail.QuerySelector("button[aria-label=Create]"));
        Assert.Equal("Morgan Ortiz", rail.QuerySelector(".happ-rail__me button.hl-user-menu__trigger")!.TextContent.Trim());
    }

    [Fact]
    public void The_rail_has_no_workspace_switcher_workspace_names_or_rev5_zones()
    {
        var rail = RenderShell().Find("[data-pane='navigation']");
        Assert.Empty(rail.QuerySelectorAll("[data-switcher], [data-shell-zone], .hl-app-shell__wordmark, [role=menuitemradio]"));
        foreach (var text in new[] { "Portfolio", "Workspaces", "PINNED", "Pinned", "GROUPS", "Groups" }) Assert.DoesNotContain(text, rail.TextContent, StringComparison.Ordinal);
        // The fixture's workspaces are Portfolio and Campus; neither names anything in the rail ("Campus" appears only inside the organization's name).
        Assert.DoesNotContain(rail.QuerySelectorAll("*"), node => node.TextContent is "Campus" or "Portfolio");
        Assert.Equal(["Morgan Ortiz"], rail.QuerySelectorAll("button[aria-haspopup]").Select(button => button.TextContent.Trim()));
    }

    [Fact]
    public void The_account_menu_follows_the_prototype_order_with_the_Organization_section()
    {
        var shell = RenderShell();
        shell.Find(".happ-rail__me button.hl-user-menu__trigger").Click();
        Assert.Equal([
            "who: Morgan OrtizFacilities manager · Meridian Campus Group", "Online", "—",
            "Organization: Meridian Campus Group (current), Lakeside Property Trust", "—",
            "Your profile", "Settings", "Admin settings", "Help and keyboard shortcuts", "About", "—", "Sign out",
        ], MenuOutline(shell.Find("[role=dialog][aria-label=Account]")));
    }

    [Fact]
    public void Switching_organization_changes_the_tenant_row_header_line_and_destinations()
    {
        using var install = new FixtureApi().Install();
        var shell = RenderShell();
        shell.Find("[data-pane='navigation'] a[href='/tasks']").Click();
        shell.Find(".happ-rail__me button.hl-user-menu__trigger").Click();
        shell.FindAll(".happ-rail__orgs label").Single(option => option.TextContent.Contains("Lakeside Property Trust", StringComparison.Ordinal)).QuerySelector("input")!.Change(true);
        Assert.Empty(shell.FindAll("[role=dialog]"));
        Assert.Equal("Lakeside Property Trust", shell.Find(".happ-rail__tenant").TextContent);
        Assert.Equal("LP", shell.Find(".happ-rail__mark").TextContent);
        Assert.Equal(["Home", "Assets", "Run report"], Links(shell));
        Assert.Equal("page", shell.Find("[data-pane='navigation'] a[href='/']").GetAttribute("aria-current"));
        shell.Find(".happ-rail__me button.hl-user-menu__trigger").Click();
        Assert.Contains("Facilities manager · Lakeside Property Trust", shell.Find("[role=dialog]").TextContent, StringComparison.Ordinal);
        Assert.True(shell.FindAll(".happ-rail__orgs label").Single(option => option.TextContent.Contains("Lakeside Property Trust", StringComparison.Ordinal)).QuerySelector("input")!.HasAttribute("checked"));
        Assert.False(shell.FindAll(".happ-rail__orgs label").Single(option => option.TextContent.Contains("Meridian Campus Group", StringComparison.Ordinal)).QuerySelector("input")!.HasAttribute("checked"));
    }

    [Fact]
    public void Home_restores_from_the_address()
    {
        var shell = RenderShell("http://localhost/");
        shell.WaitForAssertion(() => Assert.Equal("page", shell.Find("[data-pane='navigation'] a[href='/']").GetAttribute("aria-current")));
        Assert.Equal("http://localhost/", Services.GetRequiredService<NavigationManager>().Uri);
    }

    // P2: link labels and the account trigger name remain accessible when visually hidden.
    [Fact]
    public void The_rail_labels_are_never_removed_from_the_accessibility_tree()
    {
        var css = System.Text.RegularExpressions.Regex.Replace(BlockData.RailCss, @"/\*[\s\S]*?\*/", string.Empty);
        var labelRules = css.Split('}').Select(rule => rule.Split('{')).Where(rule => rule.Length == 2 && rule[0].Contains(".happ-rail__label", StringComparison.Ordinal)).ToArray();
        Assert.Empty(labelRules.Where(rule => System.Text.RegularExpressions.Regex.IsMatch(rule[1], @"display:\s*none")).Select(rule => rule[0].Trim()));
        var hidden = labelRules.Where(rule => rule[1].Contains("clip-path: inset(50%)", StringComparison.Ordinal)).Select(rule => rule[0]).ToArray();
        Assert.Contains(hidden, selector => selector.Contains("[data-rail-labels=\"false\"]", StringComparison.Ordinal));
        Assert.Contains(css.Split('}'), rule => rule.Contains("[data-form=\"phone\"]", StringComparison.Ordinal) && rule.Contains(".hl-user-menu__trigger-name", StringComparison.Ordinal) && rule.Contains("clip-path: inset(50%)", StringComparison.Ordinal));
    }
}
