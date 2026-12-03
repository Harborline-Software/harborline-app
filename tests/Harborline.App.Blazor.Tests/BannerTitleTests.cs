using Bunit;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Microsoft.AspNetCore.Components;

namespace Harborline.App.Blazor.Tests;

/// <summary>The Banner's page title is a banner.title block, as in the prototype's crumbs(). Mirrors BannerTitle.test.tsx.</summary>
public sealed class BannerTitleTests : BunitContext
{
    [Fact]
    public void The_Banner_trail_uses_platform_Breadcrumb_and_its_leading_slot()
    {
        var banner = Draw(new([new("Tasks", "/tasks"), new("Replace filter")], "T", "MC", "Meridian Campus Group", default));
        Assert.NotNull(banner.Find(".hl-breadcrumb .hl-breadcrumb__leading .happ-crumbs__icon"));
        Assert.Equal([("A", "Tasks"), ("SPAN", "/Replace filter")], banner.FindAll(".hl-breadcrumb__item")
            .Select(item => (item.QuerySelector("a, [aria-current]")!.TagName, item.TextContent)));
    }

    [Fact]
    public async Task A_record_trail_is_the_list_as_a_link_a_slash_and_the_record_as_the_bold_current_page()
    {
        string? went = null;
        var banner = Draw(new([new("Tasks", "/tasks"), new("Replace filter")], "T", "MC", "Meridian Campus Group", EventCallback.Factory.Create<string>(this, href => went = href)));
        var nav = banner.Find("[data-block-kind='banner.title'] nav[aria-label='You are here']");
        Assert.Equal(["Tasks", "/Replace filter"], nav.QuerySelectorAll(".hl-breadcrumb__item").Select(item => item.TextContent));
        Assert.Equal("T", nav.QuerySelector(".happ-crumbs__icon")!.GetAttribute("data-initials"));
        Assert.Equal("/tasks", nav.QuerySelector("a")!.GetAttribute("href"));
        Assert.Equal("page", nav.QuerySelector("[aria-current]")!.GetAttribute("aria-current"));
        await banner.FindComponent<BannerTitle>().Instance.Follow("/tasks");
        Assert.Equal("/tasks", went);
    }

    [Fact]
    public void The_tenant_mark_and_name_lead_then_a_slash_when_the_rail_is_compact()
    {
        var banner = Draw(new([new("Home")], null, "MC", "Meridian Campus Group", default));
        Assert.Equal("MCMeridian Campus Group/", banner.Find(".hl-breadcrumb__leading").TextContent);
        Assert.Equal("Home", banner.Find("[aria-current=page]").TextContent);
    }

    private IRenderedComponent<CascadingValue<BannerTitleModel>> Draw(BannerTitleModel model)
    {
        JSInterop.SetupModule("./breadcrumb-navigation.js").Mode = JSRuntimeMode.Loose;
        return Render<CascadingValue<BannerTitleModel>>(p => p.Add(x => x.Value, model)
            .AddChildContent<BlockRegistry>(registry => registry.Add(x => x.Page, BlockData.Banner with { Blocks = BlockData.Banner.Blocks.Where(block => block.Kind == "banner.title").ToArray() })));
    }
}
