using AngleSharp.Dom;
using Bunit;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Microsoft.AspNetCore.Components;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

/// <summary>
/// Screen sizes, after the DES-0008 prototype (app.js isPhone, railHtml at 640px and below, banner.panes, panel.back, backRow; v7.css
/// phone rules). A phone (640px or narrower) gets the bottom tab bar in place of the rail, the phone Banner set, and panels as push
/// sheets with a Back row. The widths are the prototype's phone (390) and a desktop (1280). Mirrors apps/react/src/__tests__/screenSizes.test.tsx.
/// </summary>
public sealed class ScreenSizeTests : BunitContext
{
    [Fact]
    public void At_390px_the_Navigation_pane_is_the_bottom_tab_bar_and_the_Banner_shows_the_phone_set()
    {
        var shell = RenderShell(390, "http://localhost/tasks");
        var rail = shell.Find("[data-pane='navigation'] nav.happ-rail");
        Assert.Equal("phone", rail.GetAttribute("data-form"));
        Assert.Equal(["happ-rail__search", "happ-rail__items", "happ-rail__you"], rail.Children.Select(part => part.ClassName));
        Assert.NotNull(rail.QuerySelector("button[aria-label=Search]"));
        Assert.NotNull(rail.QuerySelector("button[aria-label=Create]"));
        Assert.Equal(["Home", "Assets", "Run report", "Tasks"], rail.QuerySelectorAll(".happ-rail__items a").Select(tab => tab.TextContent));
        Assert.Equal("Tasks", rail.QuerySelector("a[aria-current='page']")!.TextContent);
        Assert.NotNull(rail.LastElementChild!.QuerySelector("button[aria-haspopup='dialog'] .hl-avatar"));
        // The prototype's phone Banner: the tenant's mark, the page title, and the End sidebar and End panel switches only.
        Assert.Equal("MC", shell.Find("[data-pane='banner'] .happ-crumbs__mark").TextContent);
        Assert.Equal("Tasks", shell.Find("[data-pane='banner'] [aria-current='page']").TextContent);
        Assert.Equal(["End sidebar", "End panel"], BannerControls(shell));
    }

    [Fact]
    public void The_tab_bar_avatar_opens_the_account_menu()
    {
        var shell = RenderShell(390);
        shell.Find("[data-pane='navigation'] .happ-rail__me button.hl-user-menu__trigger").Click();
        Assert.NotNull(shell.Find("[role=dialog][aria-label=Account]"));
    }

    [Fact]
    public void A_panel_opens_as_a_push_sheet_with_a_Back_row_naming_the_page()
    {
        var shell = RenderShell(390, "http://localhost/tasks");
        shell.FindAll("[data-pane='banner'] button").Single(button => button.GetAttribute("aria-label") == "End panel").Click();
        Assert.Empty(shell.FindAll("[data-pane='end-panel'] [role=tablist]"));
        shell.Find("[data-pane='end-panel'] button[aria-label='Back to Tasks']").Click();
        Assert.Empty(shell.FindAll("[data-pane='end-panel']"));
    }

    [Fact]
    public void At_1280px_the_desktop_rail_draws()
    {
        var shell = RenderShell(1280);
        var rail = shell.Find("[data-pane='navigation'] nav.happ-rail");
        Assert.Null(rail.GetAttribute("data-form"));
        Assert.Equal(["happ-rail__top", "happ-rail__search", "happ-rail__items", "happ-rail__you"], rail.Children.Select(part => part.ClassName));
        Assert.Equal(["End sidebar", "Bottom panel", "End panel"], BannerControls(shell));
    }

    [Fact]
    public async Task Crossing_640px_switches_between_the_tab_bar_and_the_rail()
    {
        var shell = RenderShell(1280);
        string? Form() => shell.Find("[data-pane='navigation'] nav.happ-rail").GetAttribute("data-form");
        await shell.InvokeAsync(() => shell.Instance.SetViewportWidth(640));
        Assert.Equal("phone", Form());
        await shell.InvokeAsync(() => shell.Instance.SetViewportWidth(641));
        Assert.Null(Form());
    }

    private IRenderedComponent<Shell> RenderShell(double width, string? address = null)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(width);
        if (address is not null) Services.GetRequiredService<NavigationManager>().NavigateTo(address);
        var shell = Render<Shell>();
        shell.WaitForAssertion(() => Assert.NotNull(shell.Find("[data-pane='banner'] nav[aria-label='You are here']")));
        return shell;
    }

    private static string[] BannerControls(IRenderedComponent<Shell> shell) =>
        shell.FindAll("[data-pane='banner'] button").Select(button => button.GetAttribute("aria-label") ?? button.TextContent).ToArray();
}
