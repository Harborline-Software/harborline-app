using System.Text.Json;
using AngleSharp.Dom;
using Bunit;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

/// <summary>
/// The rev7 frame's resize handles and the Banner's pane switches (DES-0008 prototype: banner.panes, SPLIT). Expected sizes are
/// the prototype's SPLIT literals: rail 180-360 (default 236, folds below 150), panel 320-900 (default 480), bottom 120-520
/// (default 220). Mirrors apps/react/src/__tests__/paneResize.test.tsx.
/// </summary>
public sealed class ShellResizeTests : BunitContext
{
    private const string Key = "happ.shell.layout";

    [Fact]
    public void The_Banner_ends_with_the_End_sidebar_Bottom_panel_and_End_panel_switches_all_off()
    {
        var shell = RenderShell();
        Assert.Equal([("End sidebar", "false"), ("Bottom panel", "false"), ("End panel", "false")], Switches(shell));
        Assert.Equal(["banner.title", "nav.bar"], shell.FindAll("[data-pane='banner'] [data-block-kind]").Select(block => block.GetAttribute("data-block-kind")!));
        Assert.NotNull(shell.Find("[data-pane='banner'] [role='group'][aria-label='Layout']"));
    }

    // P1: at desktop width the End sidebar holds its empty zone only; the End panel's tab strip (panel.tabs, wide) is not its block.
    [Fact]
    public void The_End_sidebar_at_desktop_width_holds_its_empty_zone_and_no_refusal_note()
    {
        var shell = RenderShell();
        Switch(shell, "End sidebar").Click();
        Assert.Equal(["nav.shortcuts"], shell.FindAll("[data-pane='end-sidebar'] [data-block-kind]").Select(block => block.GetAttribute("data-block-kind")!));
        Assert.Empty(shell.FindAll("[data-pane='end-sidebar'] [role='note']"));
    }

    [Fact]
    public void Each_switch_opens_and_closes_its_pane_with_an_empty_state_where_the_app_has_nothing_yet()
    {
        var shell = RenderShell();
        Switch(shell, "End sidebar").Click();
        Assert.Equal("true", Switch(shell, "End sidebar").GetAttribute("aria-pressed"));
        Assert.Contains("Nothing here yet", shell.Find("[data-pane='end-sidebar']").TextContent, StringComparison.Ordinal);
        Switch(shell, "Bottom panel").Click();
        Assert.Contains("Nothing here yet", shell.Find("[data-pane='bottom-panel']").TextContent, StringComparison.Ordinal);
        Switch(shell, "End panel").Click();
        Assert.Equal(["Pilot"], shell.FindAll("[data-pane='end-panel'] [role='tab']").Select(tab => tab.TextContent));
        Assert.Contains("Pilot sees what you see", shell.Find("[data-pane='end-panel'] [data-panel-id='pilot']").TextContent, StringComparison.Ordinal);
        Assert.Equal([("End sidebar", "true"), ("Bottom panel", "true"), ("End panel", "true")], Switches(shell));
        Assert.Equal(["navigation", "banner", "main", "end-sidebar", "end-panel", "bottom-panel"], Panes(shell));

        foreach (var name in new[] { "End sidebar", "Bottom panel", "End panel" }) Switch(shell, name).Click();
        Assert.Equal(["navigation", "banner", "main"], Panes(shell));
        Assert.Equal([("End sidebar", "false"), ("Bottom panel", "false"), ("End panel", "false")], Switches(shell));
    }

    [Fact]
    public void Handles_appear_for_the_rail_the_End_panel_and_the_Bottom_panel_once_each_is_open()
    {
        var shell = RenderShell();
        Assert.Equal(["rail"], Handles(shell));
        Switch(shell, "End panel").Click();
        Switch(shell, "Bottom panel").Click();
        Switch(shell, "End sidebar").Click();
        Assert.Equal(["rail", "end-panel", "bottom-panel"], Handles(shell));
        Assert.Equal("236", Handle(shell, "rail").GetAttribute("aria-valuenow"));
        Assert.Equal("480", Handle(shell, "end-panel").GetAttribute("aria-valuenow"));
        Assert.Equal("220", Handle(shell, "bottom-panel").GetAttribute("aria-valuenow"));
    }

    [Fact]
    public void A_resize_is_stored_passed_back_to_the_frame_and_saved_for_this_browser()
    {
        var shell = RenderShell();
        Switch(shell, "End panel").Click();
        Switch(shell, "Bottom panel").Click();
        Handle(shell, "rail").KeyDown(new KeyboardEventArgs { Key = "End" });
        Handle(shell, "end-panel").KeyDown(new KeyboardEventArgs { Key = "ArrowLeft" });
        Handle(shell, "bottom-panel").KeyDown(new KeyboardEventArgs { Key = "Home" });
        Assert.Equal("360", Handle(shell, "rail").GetAttribute("aria-valuenow"));
        Assert.Equal("496", Handle(shell, "end-panel").GetAttribute("aria-valuenow"));
        Assert.Equal("120", Handle(shell, "bottom-panel").GetAttribute("aria-valuenow"));
        var style = shell.Find("[data-revision='7']").GetAttribute("style")!;
        Assert.Contains("--hl-app-shell-rail-size-labeled: 360px", style, StringComparison.Ordinal);
        Assert.Contains("--hl-app-shell-panel-size: 496px", style, StringComparison.Ordinal);
        Assert.Contains("--hl-app-shell-bottom-size: 120px", style, StringComparison.Ordinal);
        Assert.Equal("""{"sizes":{"rail":360,"end-panel":496,"bottom-panel":120},"railLabels":true,"railShown":true}""", Saved());

        Handle(shell, "end-panel").DoubleClick();
        Assert.Equal("480", Handle(shell, "end-panel").GetAttribute("aria-valuenow"));
    }

    [Fact]
    public void The_rail_handle_folds_the_rail_to_compact_and_unfolds_it_at_360_keeping_the_rail_shown()
    {
        var shell = RenderShell();
        Handle(shell, "rail").KeyDown(new KeyboardEventArgs { Key = "Home" });
        Assert.Equal("false", shell.Find("[data-revision='7']").GetAttribute("data-rail-labels"));
        Assert.NotEmpty(shell.FindAll("[data-pane='navigation']"));
        Assert.False(JsonDocument.Parse(Saved()).RootElement.GetProperty("railLabels").GetBoolean());
        Handle(shell, "rail").KeyDown(new KeyboardEventArgs { Key = "End" });
        Assert.Equal("true", shell.Find("[data-revision='7']").GetAttribute("data-rail-labels"));
        Assert.Equal("360", Handle(shell, "rail").GetAttribute("aria-valuenow"));
        Assert.True(JsonDocument.Parse(Saved()).RootElement.GetProperty("railLabels").GetBoolean());
    }

    [Fact]
    public void Sizes_and_the_rail_fold_restore_from_this_browser_on_load()
    {
        var shell = RenderShell("""{"sizes":{"rail":300,"end-panel":640,"bottom-panel":400},"railLabels":false}""");
        shell.WaitForAssertion(() => Assert.Equal("false", shell.Find("[data-revision='7']").GetAttribute("data-rail-labels")));
        Switch(shell, "End panel").Click();
        Switch(shell, "Bottom panel").Click();
        Assert.Contains("--hl-app-shell-rail-size-labeled: 300px", shell.Find("[data-revision='7']").GetAttribute("style"), StringComparison.Ordinal);
        Assert.Equal("640", Handle(shell, "end-panel").GetAttribute("aria-valuenow"));
        Assert.Equal("400", Handle(shell, "bottom-panel").GetAttribute("aria-valuenow"));
    }

    [Fact]
    public void A_stored_layout_it_cannot_read_is_ignored()
    {
        var shell = RenderShell("{not json");
        Assert.Equal("236", Handle(shell, "rail").GetAttribute("aria-valuenow"));
        Assert.Equal("true", shell.Find("[data-revision='7']").GetAttribute("data-rail-labels"));
    }

    private IRenderedComponent<Shell> RenderShell(string? stored = null)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1400);
        JSInterop.Setup<string?>("localStorage.getItem", Key).SetResult(stored);
        var shell = Render<Shell>();
        shell.WaitForAssertion(() => Assert.Equal(["navigation", "banner", "main"], Panes(shell)));
        return shell;
    }

    private string Saved() => (string)JSInterop.Invocations["localStorage.setItem"].Last().Arguments[1]!;
    private static IElement Switch(IRenderedComponent<Shell> shell, string name) =>
        shell.Find($"[data-pane='banner'] [data-block-kind='nav.bar'] button[aria-label='{name}']");
    private static (string, string)[] Switches(IRenderedComponent<Shell> shell) =>
        shell.FindAll("[data-pane='banner'] [data-block-kind='nav.bar'] button").Select(button => (button.GetAttribute("aria-label")!, button.GetAttribute("aria-pressed")!)).ToArray();
    private static IElement Handle(IRenderedComponent<Shell> shell, string pane) => shell.Find($"[role='separator'][data-split='{pane}']");
    private static string[] Handles(IRenderedComponent<Shell> shell) => shell.FindAll("[role='separator'][data-split]").Select(handle => handle.GetAttribute("data-split")!).ToArray();
    private static string[] Panes(IRenderedComponent<Shell> shell) => shell.FindAll("[data-pane]").Select(pane => pane.GetAttribute("data-pane")!).ToArray();
}
