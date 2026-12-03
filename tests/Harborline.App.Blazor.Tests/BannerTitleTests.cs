using Bunit;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Microsoft.AspNetCore.Components;

namespace Harborline.App.Blazor.Tests;

/// <summary>The Banner's page title is a banner.title block, as in the prototype's crumbs(). Mirrors BannerTitle.test.tsx.</summary>
public sealed class BannerTitleTests : BunitContext
{
    [Fact]
    public void A_record_trail_is_the_list_as_a_link_a_slash_and_the_record_as_the_bold_current_page()
    {
        string? went = null;
        var banner = Draw(new([new("Tasks", "/tasks"), new("Replace filter")], "T", "MC", "Meridian Campus Group", EventCallback.Factory.Create<string>(this, href => went = href)));
        var nav = banner.Find("[data-block-kind='banner.title'] nav[aria-label='You are here']");
        Assert.Equal([("happ-crumbs__icon", ""), ("happ-crumbs__step", "Tasks"), ("happ-crumbs__sep", "/"), ("happ-crumbs__step", "Replace filter")],
            nav.Children.Select(child => (child.ClassName!, child.TextContent)));
        Assert.Equal("T", nav.QuerySelector(".happ-crumbs__icon")!.GetAttribute("data-initials"));
        Assert.Equal("/tasks", nav.QuerySelector("a")!.GetAttribute("href"));
        Assert.Equal("page", nav.QuerySelector("[aria-current]")!.GetAttribute("aria-current"));
        banner.Find("nav a").Click();
        Assert.Equal("/tasks", went);
    }

    [Fact]
    public void The_tenant_mark_and_name_lead_then_a_slash_when_the_rail_is_compact()
    {
        var banner = Draw(new([new("Home")], null, "MC", "Meridian Campus Group", default));
        Assert.Equal([("happ-crumbs__mark", "MC"), ("happ-crumbs__tenant", "Meridian Campus Group"), ("happ-crumbs__sep", "/"), ("happ-crumbs__step", "Home")],
            banner.Find("nav[aria-label='You are here']").Children.Select(child => (child.ClassName!, child.TextContent)));
    }

    private IRenderedComponent<CascadingValue<BannerTitleModel>> Draw(BannerTitleModel model) =>
        Render<CascadingValue<BannerTitleModel>>(p => p.Add(x => x.Value, model)
            .AddChildContent<BlockRegistry>(registry => registry.Add(x => x.Page, FixtureApi.Data.Banner with { Blocks = FixtureApi.Data.Banner.Blocks.Where(block => block.Kind == "banner.title").ToArray() })));
}
