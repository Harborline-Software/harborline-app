using Bunit;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Harborline.UIAdapters.Blazor.Components.Layout;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

/// <summary>T-1311. The Shell composes the rev7 app shell's panes in the ADR-0200 order.</summary>
public sealed class ShellPaneTests : BunitContext
{
    [Fact]
    public void Panes_render_navigation_banner_main_then_the_end_panel_once_a_panel_opens()
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1280);

        var shell = Render<Shell>();

        Assert.Equal("harborline-app", shell.Find("[data-revision='7']").GetAttribute("data-shell-id"));

        shell.WaitForAssertion(() => Assert.Equal(["navigation", "banner", "main"], Panes(shell)));
        var pilot = shell.FindAll("[data-pane='banner'] button[aria-pressed]").Single(button => button.TextContent.Trim() == "Pilot");
        Assert.Equal("false", pilot.GetAttribute("aria-pressed"));
        pilot.Click();
        Assert.Equal(["navigation", "banner", "main", "end-panel"], Panes(shell));
        Assert.Equal("Pilot", shell.Find("[data-pane='end-panel'] [data-panel-id='pilot'] h2").TextContent);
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
        Assert.Equal(["H2", "BUTTON", "SECTION"], notes.Children.Select(child => child.TagName));
        Assert.Equal("panels.notes", notes.Children[0].TextContent);
        Assert.Equal("happ-pilot", notes.Children[2].ClassName);
        Assert.Equal("<p>panels.notes: This application surface is not available in this version.</p>", notes.Children[2].InnerHtml);
    }

    [Fact]
    public void A_declaration_with_a_duplicate_navigation_identity_is_refused()
    {
        var exception = Assert.Throws<InvalidOperationException>(() => RenderDeclared(Declaration(["forms", "forms"])));
        Assert.Equal("duplicate-nav-identity", exception.Message);
    }

    [Fact]
    public void The_rail_pins_at_most_eight_items()
    {
        var shell = RenderDeclared(Declaration(["asset-types", "forms", "workflows", "standards", "defaults", "terminology", "documents", "taxonomies", "reports", "data-exchanges", "standing-rules", "schedules", "views"]));

        shell.WaitForElement("[data-shell-zone='groups']");
        for (var pin = 0; pin < 9; pin++) shell.FindAll("[data-shell-zone='groups'] .hl-app-shell__pin-toggle")[0].Click();

        Assert.Equal("8", shell.Find("[data-shell-zone='pinned']").GetAttribute("data-zone-cap"));
        Assert.Equal(8, shell.FindAll("[data-shell-zone='pinned'] [data-shell-row]").Count);
        Assert.Equal(5, shell.FindAll("[data-shell-zone='groups'] [data-shell-row]").Count);
    }

    private static PackNavigationDeclaration Declaration(string[]? itemIds = null, IReadOnlyList<PackPanelDeclaration>? PanelSet = null) =>
        new([new("workshop", "workshop.workspace", Groups: [new("definitions", "workshop.definitions", itemIds ?? ["forms"])])], PanelSet: PanelSet);

    private IRenderedComponent<Shell> RenderDeclared(PackNavigationDeclaration declaration, double width = 1280)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new DeclaredNavigation(declaration));
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(width);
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

/// <summary>Drives the rev7 Navigation pane's workspace switcher, shown when the declaration has more than one workspace.</summary>
internal static class ShellWorkspaceSwitcher
{
    public static void SelectWorkspace(this IRenderedComponent<Shell> shell, string label)
    {
        shell.Find("[data-pane='navigation'] [data-switcher] button[aria-haspopup='menu']").Click();
        shell.FindAll("[role='menuitemradio']").Single(option => option.QuerySelector(".hl-app-shell__switcher-label")!.TextContent == label).Click();
    }

    public static string? ActiveWorkspace(this IRenderedComponent<Shell> shell) =>
        shell.Find("[data-pane='navigation'] [data-switcher] button[aria-haspopup='menu']").GetAttribute("title");
}
