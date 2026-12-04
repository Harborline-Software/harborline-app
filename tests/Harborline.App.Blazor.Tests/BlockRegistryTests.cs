using Bunit;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

public sealed class BlockRegistryTests : BunitContext
{
    [Fact]
    public void Known_and_unknown_kinds_render_in_order_with_refusal()
    {
        var page = new BlockPage("test", [new("known", "page.header", "Known"), new("unknown", "not.registered")], []);
        var view = Render<BlockRegistry>(p => p.Add(x => x.Page, page));
        Assert.Equal(new[] { "page.header", "not.registered" }, view.FindAll("[data-block-kind]").Select(x => x.GetAttribute("data-block-kind")));
        Assert.Equal("Known", view.Find("h1").TextContent);
        Assert.Contains("view_definition.kind_unknown: No renderer for block kind not.registered", view.Find("[role=note]").TextContent);
        Assert.Equal("true", view.Find("[role=note]").GetAttribute("data-block-gap"));
    }
    [Fact]
    public void Tasks_page_is_only_ordered_blocks_with_fixture_records()
    {
        var view = Render<BlockRegistry>(p => p.Add(x => x.Page, FixtureApi.Data.CampusTasks));
        var blocks = view.Nodes.OfType<AngleSharp.Dom.IElement>().ToArray();
        Assert.Equal(new[] { "head", "views" }, blocks.Select(x => x.GetAttribute("data-block-id")));
        Assert.Equal(new[] { "page.header", "layout.views" }, blocks.Select(x => x.GetAttribute("data-block-kind")));
        var children = view.Find("[data-block-view=list]").Children;
        Assert.Equal(new[] { "places", "systems", "rows" }, children.Select(x => x.GetAttribute("data-block-id")));
        Assert.Equal(new[] { "layout.list", "layout.list", "layout.list" }, children.Select(x => x.GetAttribute("data-block-kind")));
        var places = view.Find("[data-block-id=places]").TextContent;
        // By place lists the top of the location tree (campus); the buildings are a level down, on each campus's place page.
        Assert.Equal(["North Campus | 4", "South Campus | 1"], view.FindAll("[data-block-id=places] p").Select(row => row.TextContent));
        _ = places;
        var systems = view.Find("[data-block-id=systems]").TextContent;
        Assert.Contains("HVAC | 2", systems); Assert.Contains("Electrical | 2", systems); Assert.Contains("Heating | 1", systems);
        var rows = view.Find("[data-block-id=rows]").TextContent;
        foreach (var title in new[] { "Inspect air handler", "Repair lighting", "Replace filter", "Test emergency power", "Check boiler" }) Assert.Contains(title, rows);
    }
    [Fact]
    public void Switching_views_refuses_unknown_nested_kind()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        var page = new BlockPage("test", [new("views", "layout.views", "Task views", Display: new BlockDisplay([
            new("first", "First", [new("known", "page.header", "Known")]),
            new("second", "Second", [new("missing", "not.registered")])
        ]))], []);
        var view = Render<BlockRegistry>(p => p.Add(x => x.Page, page));
        Assert.Equal("known", view.Find("[data-block-view=first] > [data-block-kind]").GetAttribute("data-block-id"));
        view.Find("[role=radio][data-hl-option=second]").Click();
        var children = view.Find("[data-block-view=second]").Children;
        Assert.Equal(new[] { "missing" }, children.Select(x => x.GetAttribute("data-block-id")));
        Assert.Equal(new[] { "not.registered" }, children.Select(x => x.GetAttribute("data-block-kind")));
        Assert.Contains("view_definition.kind_unknown: No renderer for block kind not.registered", view.Find("[role=note]").TextContent);
        Assert.Equal("true", view.Find("[role=note]").GetAttribute("data-block-gap"));
    }
    // S1: a pane with nothing in it is still a page of blocks: its empty zone is the surfaces block (the prototype's empty zone,
    // nav.shortcuts bound to the pane's surfaces), whose renderer draws the platform empty state. Expected values: tests/fixtures/blocks/pages/empty-pane.json.
    [Fact]
    public void An_empty_pane_is_its_surfaces_block_with_the_empty_state_inside()
    {
        var view = Render<BlockRegistry>(p => p.Add(x => x.Page, FixtureApi.Data.EmptyPane));
        var blocks = view.Nodes.OfType<AngleSharp.Dom.IElement>().ToArray();
        Assert.Equal([("surfaces", "nav.shortcuts")], blocks.Select(x => (x.GetAttribute("data-block-id"), x.GetAttribute("data-block-kind"))));
        Assert.Contains("Nothing here yet", view.Find("[data-block-kind='nav.shortcuts'] .happ-empty-pane").TextContent);
    }
    [Fact]
    public void An_empty_view_is_an_empty_view_element_as_in_React()
    {
        var page = new BlockPage("test", [new("views", "layout.views", Display: new BlockDisplay([new("none", "None", [])]))], []);
        var view = Render<BlockRegistry>(p => p.Add(x => x.Page, page));
        Assert.Equal(string.Empty, view.Find("[data-block-view=none]").InnerHtml.Trim());
    }
    [Fact]
    public void Reads_prototype_kind_catalogue()
    {
        Assert.Equal(new[] { "measure.summary", "layout.table", "layout.board", "layout.map", "layout.list", "layout.views", "record.details", "harness.welcome", "text.runs", "page.header", "page.feature", "navigator.tree", "capture.field", "layout.calendar", "layout.files", "helm.widget", "people.profile", "note.list", "note.start", "note.room", "people.org", "people.conversation", "measure.chart", "layout.timeline", "layout.pivot", "record.activity", "record.path", "nav.shortcuts", "media.image", "media.embed", "layout.tabs", "harness.ask", "form.section", "filter.bar", "nav.rail", "nav.bar", "harness.report", "banner.title" }, BlockData.Kinds);
    }
    [Fact]
    public void Tasks_opens_from_rail()
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        var shell = Render<Shell>();
        shell.Find("[data-pane=navigation] a[href='/tasks']").Click();
        Assert.Equal(new[] { "page.header", "layout.views" }, shell.FindAll("main .happ-page > [data-block-kind]").Select(x => x.GetAttribute("data-block-kind")));
        Assert.NotNull(shell.Find("[data-block-view=list] > [data-block-kind='layout.list']"));
        shell.Find("[data-block-id=places]").MarkupMatches("""<div data-block-id="places" data-block-kind="layout.list"><div class="hl-card" data-hl-variant="outlined" data-hl-padding="md" data-hl-orientation="vertical" data-hl-separators="false"><h2 class="hl-card__title">By place</h2><div class="hl-card__content" data-hl-flex="false" data-hl-padding="md"><p><a href="/tasks/place/loc/North%20Campus">North Campus | 4</a></p><p><a href="/tasks/place/loc/South%20Campus">South Campus | 1</a></p></div></div></div>""");
        Assert.Equal("Tasks", shell.Find("[data-pane=navigation] a[aria-current=page]").TextContent);
    }
}
