using Bunit;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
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

        var shell = Render<Shell>();

        shell.WaitForAssertion(() => Assert.Equal(["navigation", "banner", "main"], Panes(shell)));
        var pilot = shell.FindAll("[data-pane='banner'] button[aria-pressed]").Single(button => button.TextContent.Trim() == "Pilot");
        Assert.Equal("false", pilot.GetAttribute("aria-pressed"));
        pilot.Click();
        Assert.Equal(["navigation", "banner", "main", "end-panel"], Panes(shell));
        Assert.Equal("Pilot", shell.Find("[data-pane='end-panel'] [data-panel-id='pilot'] h2").TextContent);
        Assert.Null(shell.Find("[data-pane='end-panel']").GetAttribute("data-overlay"));
    }

    private static string[] Panes(IRenderedComponent<Shell> shell) =>
        shell.FindAll("[data-pane]").Select(pane => pane.GetAttribute("data-pane")!).ToArray();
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
