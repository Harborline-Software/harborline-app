using System.Text.Json;
using AngleSharp.Dom;
using Bunit;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Harborline.UIAdapters.Blazor.Components.Layout;
using Harborline.UIAdapters.Blazor.Components.Feedback;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.AspNetCore.Components.Web;

namespace Harborline.App.Blazor.Tests;

/// <summary>
/// The Banner's controls, the End panel's tab strip and the rail switch, after the DES-0008 prototype (app.js banner.lead,
/// banner.needs, banner.panes, banner.you, panelTabs, rail-toggle; v7.css .v7-tip). Expected text is the prototype's data-tip and
/// aria-label wording. Mirrors apps/react/src/__tests__/chrome.test.tsx.
/// </summary>
public sealed class ChromeTests : BunitContext
{
    private const string Key = "happ.shell.layout";

    [Fact]
    public async Task Each_tooltip_is_worded_as_the_prototype_does_with_its_shortcut()
    {
        var shell = RenderShell();
        Assert.Equal(["Toggle end sidebar (Ctrl+Shift+B)", "Show the bottom panel (Ctrl+J)", "Show the end panel (Ctrl+Alt+B)"], new[] { await Tip(shell, "End sidebar"), await Tip(shell, "Bottom panel"), await Tip(shell, "End panel") });
        Assert.Equal(["Control+Shift+B", "Control+J", "Control+Alt+B"], Panes(shell).Select(button => button.GetAttribute("aria-keyshortcuts")!));
        Button(shell, "Bottom panel").Click();
        Button(shell, "End panel").Click();
        Assert.Equal(["Hide the bottom panel (Ctrl+J)", "Hide the end panel (Ctrl+Alt+B)"], new[] { await Tip(shell, "Bottom panel"), await Tip(shell, "End panel") });
        Assert.Equal("Hide the rail", await Tip(shell, "Navigation"));
    }

    [Fact]
    public void The_pane_switches_keep_the_prototype_order_and_pressed_state()
    {
        var shell = RenderShell();
        Button(shell, "End panel").Click();
        Assert.Equal([("End sidebar", "false"), ("Bottom panel", "false"), ("End panel", "true")],
            Panes(shell).Select(button => (button.GetAttribute("aria-label")!, button.GetAttribute("aria-pressed")!)));
    }

    [Fact]
    public async Task The_pane_shortcuts_toggle_the_panes()
    {
        var shell = RenderShell();
        await shell.InvokeAsync(() => shell.Instance.TogglePaneByKey("bottom-panel"));
        Assert.NotEmpty(shell.FindAll("[data-pane='bottom-panel']"));
        await shell.InvokeAsync(() => shell.Instance.TogglePaneByKey("end-sidebar"));
        Assert.NotEmpty(shell.FindAll("[data-pane='end-sidebar']"));
        await shell.InvokeAsync(() => shell.Instance.TogglePaneByKey("end-panel"));
        Assert.NotEmpty(shell.FindAll("[data-pane='end-panel']"));
        await shell.InvokeAsync(() => shell.Instance.TogglePaneByKey("bottom-panel"));
        Assert.Empty(shell.FindAll("[data-pane='bottom-panel']"));
    }

    [Fact]
    public async Task Hiding_the_rail_removes_the_Navigation_pane_and_the_Banner_carries_the_rail_kept_for_this_browser()
    {
        var shell = RenderShell();
        shell.Find("[data-pane='navigation'] button[aria-label='Navigation']").Click();
        Assert.Empty(shell.FindAll("[data-pane='navigation']"));
        Assert.Empty(shell.FindAll("[role='separator'][data-split='rail']"));
        Assert.Equal(["Navigation", "Search", "Create", "Meridian Campus Group", "Needs you", "End sidebar", "Bottom panel", "End panel", "Morgan Ortiz, account and rail"], Controls(shell));
        Assert.Equal("Show the rail", await Tip(shell, "Navigation"));
        Assert.Equal("false", Button(shell, "Navigation").GetAttribute("aria-pressed"));
        Assert.Equal("Search, ask Pilot or message\nCtrl K", await Tip(shell, "Search"));
        Assert.True(Button(shell, "Needs you").HasAttribute("disabled"));
        Assert.False(JsonDocument.Parse(Saved()).RootElement.GetProperty("railShown").GetBoolean());

        Button(shell, "Navigation").Click();
        Assert.NotEmpty(shell.FindAll("[data-pane='navigation']"));
        Assert.Equal(["End sidebar", "Bottom panel", "End panel"], Controls(shell));
    }

    [Fact]
    public void A_hidden_rail_restores_hidden_and_comes_back_at_its_stored_width()
    {
        var shell = RenderShell("""{"sizes":{"rail":300},"railLabels":true,"railShown":false}""");
        shell.WaitForAssertion(() => Assert.Empty(shell.FindAll("[data-pane='navigation']")));
        Button(shell, "Navigation").Click();
        Assert.Equal("300", shell.Find("[role='separator'][data-split='rail']").GetAttribute("aria-valuenow"));
    }

    [Fact]
    public void The_Banner_avatar_opens_the_account_menu_while_the_rail_is_hidden()
    {
        var shell = RenderShell();
        shell.Find("[data-pane='navigation'] button[aria-label='Navigation']").Click();
        Assert.Equal("false", Button(shell, "Morgan Ortiz, account and rail").GetAttribute("aria-expanded"));
        Button(shell, "Morgan Ortiz, account and rail").Click();
        Assert.Equal("true", Button(shell, "Morgan Ortiz, account and rail").GetAttribute("aria-expanded"));
        Assert.Contains(shell.FindAll("[data-pane='banner'] [role='dialog'][aria-label='Account'] .hl-user-menu__item"), item => item.TextContent.StartsWith("Admin settings", StringComparison.Ordinal));
    }

    [Fact]
    public void The_End_panel_is_headed_by_a_tab_strip_with_add_one_tab_per_open_panel_and_the_panel_close()
    {
        PanelSet = [new("access-details", "panels.access-details.toggle", "", 400, 300, false, "access.details"), new("notes", "panels.notes.toggle", "", 400, 300, false)];
        var shell = RenderShell();
        Button(shell, "End panel").Click();
        IElement Panel() => shell.Find("[data-pane='end-panel']");
        (string, string)[] Tabs() => Panel().QuerySelectorAll("[role='tab']").Select(tab => (tab.TextContent, tab.GetAttribute("aria-selected")!)).ToArray();
        Assert.Equal(["hl-tabs__leading", "Open tabs", "hl-tabs__closes", "hl-tabs__trailing"], Panel().QuerySelectorAll("[data-block-kind='nav.bar'] .hl-tabs__strip > *").Select(node => node.GetAttribute("aria-label") ?? node.ClassName!));
        Assert.Equal([("Access details", "true")], Tabs());
        Assert.Null(Panel().QuerySelector("h2"));

        Panel().QuerySelector("button[aria-label='Open a surface']")!.Click();
        shell.FindAll("[data-pane='end-panel'] [role='menuitem']").Single(item => item.TextContent == "panels.notes").Click();
        Assert.Equal([("Access details", "false"), ("panels.notes", "true")], Tabs());
        Assert.Equal("notes", Panel().QuerySelector("[data-panel-id]")!.GetAttribute("data-panel-id"));
        shell.FindAll("[data-pane='end-panel'] [role='tab']").Single(tab => tab.TextContent == "Access details").Click();
        Assert.Equal("access-details", Panel().QuerySelector("[data-panel-id]")!.GetAttribute("data-panel-id"));

        shell.FindAll("[data-pane='end-panel'] [role=tab]").Single(tab => tab.TextContent == "panels.notes").Click();
        shell.Find("[data-pane='end-panel'] .hl-tabs__closes button[aria-label='Close panels.notes']").Click();
        Assert.Equal([("Access details", "true")], Tabs());

        // Closing a tab that is not selected closes that tab, not the selected one.
        Panel().QuerySelector("button[aria-label='Open a surface']")!.Click();
        shell.FindAll("[data-pane='end-panel'] [role='menuitem']").Single(item => item.TextContent == "panels.notes").Click();
        shell.FindAll("[data-pane='end-panel'] [role='tab']").Single(tab => tab.TextContent == "Access details").Click();
        Assert.Equal([("Access details", "true"), ("panels.notes", "false")], Tabs());
        shell.Find("[data-pane='end-panel'] .hl-tabs__closes button[aria-label='Close panels.notes']").Click();
        Assert.Equal([("Access details", "true")], Tabs());
        Assert.Equal("access-details", Panel().QuerySelector("[data-panel-id]")!.GetAttribute("data-panel-id"));
        shell.Find("[data-pane='end-panel'] button[aria-label='Close the end panel']").Click();
        Assert.Empty(shell.FindAll("[data-pane='end-panel']"));
    }

    private IReadOnlyList<PackPanelDeclaration>? PanelSet;

    private IRenderedComponent<Shell> RenderShell(string? stored = null)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(PanelSet is null ? new FixturePackNavigationClient() : new Declared(new(
            [new("access", "access.workspace", Groups: [new("access-inspection", "access.holders", ["access.holders"])])], PanelSet: PanelSet)));
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1400);
        JSInterop.Setup<string?>("localStorage.getItem", Key).SetResult(stored);
        var shell = Render<Shell>();
        shell.WaitForAssertion(() => Assert.NotNull(shell.Find("[data-pane='banner'] nav[aria-label='You are here']")));
        return shell;
    }

    private sealed class Declared(PackNavigationDeclaration declaration) : IPackNavigationClient
    {
        public Task<PackNavigationDeclaration?> ReadAsync(CancellationToken cancellationToken = default) => Task.FromResult<PackNavigationDeclaration?>(declaration);
    }

    private string Saved() => (string)JSInterop.Invocations["localStorage.setItem"].Last().Arguments[1]!;
    private static async Task<string> Tip(IRenderedComponent<Shell> shell, string name)
    {
        var tooltip = shell.FindComponents<HarborlineTooltip>()
            .Single(item => item.FindAll("button").Any(button => button.GetAttribute("aria-label") == name));
        var trigger = tooltip.Find(".hl-tooltip__trigger > span");
        await trigger.FocusInAsync(new FocusEventArgs());
        tooltip.WaitForAssertion(() => Assert.NotEmpty(tooltip.FindAll("[role=tooltip]")), TimeSpan.FromSeconds(2));
        var text = tooltip.Find("[role=tooltip]").TextContent;
        await trigger.FocusOutAsync(new FocusEventArgs());
        return text;
    }
    private static IElement Button(IRenderedComponent<Shell> shell, string name) => shell.FindAll("button").First(button => button.GetAttribute("aria-label") == name);
    private static IElement[] Panes(IRenderedComponent<Shell> shell) => shell.FindAll("[data-pane='banner'] [data-block-kind='nav.bar'] .happ-panes button").ToArray();
    // The Banner's controls in document order: each button by its accessible name, and the tenant's name in the trail.
    private static string[] Controls(IRenderedComponent<Shell> shell) =>
        shell.FindAll("[data-pane='banner'] button, [data-pane='banner'] .happ-crumbs__tenant").Select(node => node.GetAttribute("aria-label") ?? node.TextContent).ToArray();
}
