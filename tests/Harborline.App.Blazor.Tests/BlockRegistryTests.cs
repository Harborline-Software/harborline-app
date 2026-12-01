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
    public void Patients_page_is_only_ordered_blocks_with_fixture_records()
    {
        var view = Render<BlockRegistry>(p => p.Add(x => x.Page, BlockData.Patients));
        var blocks = view.Nodes.OfType<AngleSharp.Dom.IElement>().ToArray();
        Assert.Equal(new[] { "head", "rows" }, blocks.Select(x => x.GetAttribute("data-block-id")));
        Assert.Equal(new[] { "page.header", "layout.list" }, blocks.Select(x => x.GetAttribute("data-block-kind")));
        Assert.Contains("Alex Morgan", view.Markup);
        Assert.Contains("Sam Rivera", view.Markup);
    }
    [Fact]
    public void Reads_prototype_kind_catalogue()
    {
        Assert.Equal(new[] { "measure.summary", "layout.table", "layout.board", "layout.map", "layout.list", "record.details", "harness.welcome", "text.runs", "page.header", "page.feature", "navigator.tree", "capture.field", "layout.calendar", "layout.files", "helm.widget", "people.profile", "note.list", "note.start", "note.room", "people.org", "people.conversation", "measure.chart", "layout.timeline", "layout.pivot", "record.activity", "record.path", "nav.shortcuts", "media.image", "media.embed", "layout.tabs", "harness.ask", "form.section", "filter.bar", "nav.rail", "nav.bar", "harness.report" }, BlockData.Kinds);
    }
    [Fact]
    public void Patients_opens_from_rail()
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        var shell = Render<Shell>();
        shell.Find("[data-pane=navigation] a[href='/workspaces/patients']").Click();
        Assert.Equal(new[] { "page.header", "layout.list" }, shell.FindAll("main .happ-page > [data-block-kind]").Select(x => x.GetAttribute("data-block-kind")));
    }
}
