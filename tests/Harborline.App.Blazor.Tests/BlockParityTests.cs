using AngleSharp.Dom;
using Bunit;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Microsoft.AspNetCore.Components;

namespace Harborline.App.Blazor.Tests;

/// <summary>
/// Each page's blocks must emit the shared literal snapshot under tests/fixtures/blocks/parity, which BlockParity.test.tsx holds the React
/// lane to as well. Expected markup is hand-written from the platform components at the pin and the prototype (app.js), not from this code.
/// The platform's Blazor SegmentedControl alone writes data-hl-option on each option: its value is asserted, then set aside, and empty
/// style attributes are removed (as NavRail's lane does). It writes dir only when the caller passes Direction, which the app does not, while
/// React writes dir="ltr" from the locale: this lane asserts dir is absent and the difference is reported as an open parity gap.
/// </summary>
public sealed class BlockParityTests : BunitContext
{
    private static PageScope Scope(string title = "Tasks", string? tree = null, IReadOnlyList<string>? keys = null, string? record = null, string? missing = null) =>
        new("/tasks", title, EventCallback<string>.Empty, tree, keys, record, missing);

    private static readonly BlockPage Views = new("test", [new("views", "layout.views", "Task views", Display: new BlockDisplay([
        new("first", "First", [new("known", "page.header", "Known")]),
        new("second", "Second", [new("missing", "not.registered")])
    ]))], []);

    private static (BlockPage Page, PageScope Scope) Case(string name) => name switch
    {
        "list-root" => (FixtureApi.Data.CampusTasks, Scope()),
        "list-place" => (FixtureApi.Data.CampusTasks, Scope(tree: "loc", keys: ["North Campus", "North Hall"])),
        "record" => (FixtureApi.Data.CampusTask, Scope(record: "task-3")),
        "not-found" => (FixtureApi.Data.NotFound, Scope(missing: "/nowhere")),
        "settings-section" => (FixtureApi.Data.SettingsPage, Scope(title: "Notifications")),
        "empty-pane" => (FixtureApi.Data.EmptyPane, Scope()),
        "views-switch" => (Views, Scope()),
        _ => throw new ArgumentOutOfRangeException(nameof(name)),
    };

    private static readonly Dictionary<string, string[]> Options = new()
    {
        ["list-root"] = ["list"], ["list-place"] = ["list"], ["views-switch"] = ["first", "second"],
    };

    [Theory]
    [InlineData("list-root")]
    [InlineData("list-place")]
    [InlineData("record")]
    [InlineData("not-found")]
    [InlineData("settings-section")]
    [InlineData("empty-pane")]
    [InlineData("views-switch")]
    public void Emits_the_shared_parity_snapshot(string name)
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        var (page, scope) = Case(name);
        var view = Render<CascadingValue<PageScope>>(p => p.Add(x => x.Value, scope).AddChildContent<BlockRegistry>(r => r.Add(x => x.Page, page)));
        var root = view.Nodes.OfType<IElement>().First().Owner!.CreateElement("div");
        foreach (var node in view.Nodes.ToArray()) root.AppendChild(node.Clone());
        Assert.Equal(Options.GetValueOrDefault(name, []), root.QuerySelectorAll(".hl-segmented-control__option").Select(x => x.GetAttribute("data-hl-option")));
        Assert.All(root.QuerySelectorAll(".hl-segmented-control"), control => Assert.False(control.HasAttribute("dir")));
        foreach (var element in root.QuerySelectorAll("*"))
        {
            if (element.ClassList.Contains("hl-segmented-control__option")) element.RemoveAttribute("data-hl-option");
            if (element.GetAttribute("style") is "") element.RemoveAttribute("style");
        }
        root.ChildNodes.MarkupMatches(ParityFixture.Read($"blocks/parity/{name}.html").Trim());
    }
}
