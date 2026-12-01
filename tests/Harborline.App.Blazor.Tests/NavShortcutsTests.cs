using Bunit;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Microsoft.AspNetCore.Components;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

/// <summary>The Banner's page title is a nav.shortcuts block bound to banner.title, as in the prototype. Mirrors NavShortcuts.test.tsx.</summary>
public sealed class NavShortcutsTests : BunitContext
{
    [Fact]
    public void A_record_trail_is_the_list_as_a_muted_link_then_the_record_as_the_bold_current_item()
    {
        IReadOnlyList<BannerTrailStep> trail = [new("Assets", "assets"), new("Lighting panel 01, 3.10 Corridor")];
        var banner = Render<CascadingValue<IReadOnlyList<BannerTrailStep>>>(p => p.Add(x => x.Value, trail)
            .AddChildContent<BlockRegistry>(registry => registry.Add(x => x.Page, BlockData.Banner)));
        Assert.Equal("A", banner.Find("[data-block-kind='nav.shortcuts'] .happ-crumbs__icon").GetAttribute("data-initials"));
        var link = banner.Find("nav[aria-label=Breadcrumb] a");
        Assert.Equal(("Assets", "?item=assets"), (link.TextContent, link.GetAttribute("href")));
        var current = banner.Find("nav[aria-label=Breadcrumb] [aria-current=page]");
        Assert.Equal("Lighting panel 01, 3.10 Corridor", current.TextContent);
        Assert.Contains("hl-breadcrumb__text--current", current.ClassList);
    }

    [Theory]
    [InlineData("tasks", "Tasks", "T")]
    [InlineData("home", "Home", "H")]
    public void The_breadcrumb_starts_with_the_page_alone_with_no_product_or_workspace_name(string item, string label, string initials)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1280);
        Services.GetRequiredService<NavigationManager>().NavigateTo($"http://localhost/?item={item}");
        var shell = Render<Shell>();
        shell.WaitForAssertion(() => Assert.Equal([label], shell.FindAll("[data-pane='banner'] nav[aria-label='Breadcrumb'] li").Select(step => step.TextContent.Trim())));
        var banner = shell.Find("[data-pane='banner']");
        Assert.Equal(["nav.shortcuts", "nav.bar"], banner.QuerySelectorAll("[data-block-kind]").Select(block => block.GetAttribute("data-block-kind")));
        Assert.Equal(initials, banner.QuerySelector(".happ-crumbs__icon")!.GetAttribute("data-initials"));
        foreach (var text in new[] { "Harborline", "Campus", "Portfolio", "/" })
            Assert.DoesNotContain(text, banner.QuerySelector("nav")!.TextContent, StringComparison.Ordinal);
    }
}
