using Bunit;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Harborline.UIAdapters.Blazor.Components.Layout;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.JSInterop;
using Microsoft.AspNetCore.Components;

namespace Harborline.App.Blazor.Tests;

/// <summary>T-1311. The Shell composes the rev7 app shell's panes in the ADR-0200 order.</summary>
public sealed class ShellPaneTests : BunitContext
{
    [Fact]
    public void Panes_render_navigation_banner_main_then_the_end_panel_once_a_panel_opens()
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1280);

        var shell = Render<Shell>();

        Assert.Equal("harborline-app", shell.Find("[data-revision='7']").GetAttribute("data-shell-id"));

        shell.WaitForAssertion(() => Assert.Equal(["navigation", "banner", "main"], Panes(shell)));
        var endPanel = shell.Find("[data-pane='banner'] button[aria-label='End panel']");
        Assert.Equal("false", endPanel.GetAttribute("aria-pressed"));
        endPanel.Click();
        Assert.Equal(["navigation", "banner", "main", "end-panel"], Panes(shell));
        Assert.Equal(["Pilot"], shell.FindAll("[data-pane='end-panel'] [role='tab']").Select(tab => tab.TextContent));
        Assert.Contains("Pilot sees what you see", shell.Find("[data-pane='end-panel'] [data-panel-id='pilot']").TextContent, StringComparison.Ordinal);
        Assert.Null(shell.Find("[data-pane='end-panel']").GetAttribute("data-overlay"));
    }

    // T-1311 parity with apps/react/src/App.tsx: the End panel docks once the window less the labelled rail (236px) leaves 944px.
    [Theory]
    [InlineData(480, "true")]
    [InlineData(1179, "true")]
    [InlineData(1180, null)]
    [InlineData(1280, null)]
    public async Task End_panel_overlays_main_below_1180px_and_follows_a_resize(double width, string? overlay)
    {
        var shell = RenderDeclared(Declaration(PanelSet: [new("notes", "panels.notes.toggle", "", 400, 300, true)]), width);

        shell.WaitForAssertion(() => Assert.Equal(overlay, shell.Find("[data-pane='end-panel']").GetAttribute("data-overlay")));
        await shell.InvokeAsync(() => shell.Instance.SetViewportWidth(overlay is null ? 1179 : 1180));
        Assert.Equal(overlay is null ? "true" : null, shell.Find("[data-pane='end-panel']").GetAttribute("data-overlay"));
    }

    [Fact]
    public void A_panel_without_a_label_key_is_labelled_panels_id_and_its_body_sits_directly_in_the_panel()
    {
        var shell = RenderDeclared(Declaration(PanelSet: [new("notes", "panels.notes.toggle", "", 400, 300, true)]));

        var notes = shell.WaitForElement("[data-panel-id='notes']");
        Assert.Single(shell.FindAll("[data-panel-id='notes']"));
        Assert.Equal("tabpanel", notes.ParentElement?.GetAttribute("role"));
        // The End panel's tab strip names the panel; its body sits directly in the panel.
        Assert.Equal(["SECTION"], notes.Children.Select(child => child.TagName));
        Assert.Equal("panels.notes", shell.Find("[data-pane='end-panel'] [role='tab'][aria-selected='true']").TextContent);
        Assert.Equal("happ-pilot", notes.Children[0].ClassName);
        Assert.Equal("<p>panels.notes: This application surface is not available in this version.</p>", notes.Children[0].InnerHtml);
    }

    [Fact]
    public void A_declaration_with_a_duplicate_navigation_identity_is_refused_in_the_retry_alert_and_the_built_in_shell_renders()
    {
        var shell = RenderDeclared(Declaration(["forms", "forms"], PanelSet: [new("notes", "panels.notes.toggle", "", 400, 300, true)]));

        shell.WaitForAssertion(() => Assert.Equal("Application navigation was refused: duplicate-nav-identity.", shell.Find("section[role='alert'] p").TextContent));
        Assert.Equal("Retry navigation", shell.Find("section[role='alert'] button").TextContent);
        Assert.Equal(["navigation", "banner", "main"], Panes(shell));
        // The refused declaration's default-open panel never opens, and its destinations stay off the rail.
        Assert.Equal("false", shell.Find("[data-pane='banner'] button[aria-label='End panel']").GetAttribute("aria-pressed"));
        Assert.DoesNotContain(shell.FindAll("[data-pane='navigation'] a"), link => link.GetAttribute("href") == "/forms");
        shell.Find("[data-pane='banner'] button[aria-label='End panel']").Click();
        Assert.Matches("[?&]panels=pilot(&|$)", Services.GetRequiredService<NavigationManager>().Uri);
    }

    [Fact]
    public void A_default_open_panel_stays_open_after_the_first_rail_navigation()
    {
        var shell = RenderDeclared(Declaration(PanelSet: [new("notes", "panels.notes.toggle", "", 400, 300, true)]));
        shell.WaitForElement("[data-panel-id='notes']");
        shell.FindAll("[data-pane='navigation'] a").Last().Click();
        Assert.Matches("[?&]panels=notes(&|$)", Services.GetRequiredService<NavigationManager>().Uri);
        Assert.NotNull(shell.Find("[data-pane='end-panel'] [data-panel-id='notes']"));
    }

    [Fact]
    public void A_default_open_panel_is_written_into_the_first_history_entry_by_replacing_it()
    {
        var shell = RenderDeclared(Declaration(PanelSet: [new("notes", "panels.notes.toggle", "", 400, 300, true)]));
        shell.WaitForElement("[data-panel-id='notes']");
        // The first entry is replaced, not pushed over, so Back to it reads panels=notes and keeps the panel open.
        var written = Assert.Single(Services.GetRequiredService<Bunit.TestDoubles.BunitNavigationManager>().History, entry => entry.Uri.Contains("panels=notes", StringComparison.Ordinal));
        Assert.True(written.Options.ReplaceHistoryEntry);
        Assert.Matches("[?&]panels=notes(&|$)", Services.GetRequiredService<NavigationManager>().Uri);
    }

    [Fact]
    public void A_viewport_module_that_fails_leaves_the_shell_running_with_the_end_panel_docked()
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new DeclaredNavigation(Declaration(PanelSet: [new("notes", "panels.notes.toggle", "", 400, 300, true)])));
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupModule("./viewport.js").Setup<double>("watchWidth", _ => true).SetException(new JSException("viewport.js failed"));

        var shell = Render<Shell>();

        shell.WaitForAssertion(() => Assert.Null(shell.Find("[data-pane='end-panel']").GetAttribute("data-overlay")));
    }

    // T-1311 parity with React, which reads window.innerWidth before its first paint: until viewport.js reports the
    // width, an open End panel is not rendered at all, so a narrow window never docks it and then flips it to an overlay.
    [Fact]
    public void An_open_end_panel_waits_for_the_window_width_before_it_docks_or_overlays()
    {
        var width = JSInterop.SetupModule("./viewport.js").Setup<double>("watchWidth", _ => true);
        var shell = RenderDeclared(Declaration(PanelSet: [new("notes", "panels.notes.toggle", "", 400, 300, true)]), width: null);

        shell.WaitForAssertion(() => Assert.Equal("true", shell.Find("[data-pane='banner'] button[aria-label='End panel']").GetAttribute("aria-pressed")));
        Assert.Equal(["navigation", "banner", "main"], Panes(shell));

        width.SetResult(480);
        shell.WaitForAssertion(() => Assert.Equal("true", shell.Find("[data-pane='end-panel']").GetAttribute("data-overlay")));
    }

    private static PackNavigationDeclaration Declaration(string[]? itemIds = null, IReadOnlyList<PackPanelDeclaration>? PanelSet = null) =>
        new([new("workshop", "workshop.workspace", Groups: [new("definitions", "workshop.definitions", itemIds ?? ["forms"])])], PanelSet: PanelSet);

    private IRenderedComponent<Shell> RenderDeclared(PackNavigationDeclaration declaration, double? width = 1280)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new DeclaredNavigation(declaration));
        JSInterop.Mode = JSRuntimeMode.Loose;
        if (width is { } known) JSInterop.SetupViewport(known);
        return Render<Shell>();
    }

    private sealed class DeclaredNavigation(PackNavigationDeclaration declaration) : IPackNavigationClient
    {
        public Task<PackNavigationDeclaration?> ReadAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<PackNavigationDeclaration?>(declaration);
    }

    private static string[] Panes(IRenderedComponent<Shell> shell) =>
        shell.FindAll("[data-pane]").Select(pane => pane.GetAttribute("data-pane")!).ToArray();
}

/// <summary>The window width Shell reads through wwwroot/viewport.js.</summary>
internal static class ShellViewport
{
    public static void SetupViewport(this BunitJSInterop jsInterop, double width) =>
        jsInterop.SetupModule("./viewport.js").Setup<double>("watchWidth", _ => true).SetResult(width);
}
