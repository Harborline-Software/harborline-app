using AngleSharp.Dom;
using Bunit;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Microsoft.AspNetCore.Components;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

/// <summary>
/// Each page's blocks must emit the shared literal snapshot under tests/fixtures/blocks/parity, which BlockParity.test.tsx holds the React
/// lane to as well. The snapshots were composed, not captured: hl-* markup from the platform components at the pin, copy from the prototype
/// (app.js), data from the fixtures. The data-block wrappers and happ-* structure were read from the app's own block code, so for those parts
/// the snapshot holds the two hosts to each other. tests/fixtures/blocks/parity/README.md records how each file was produced.
/// The platform's Blazor SegmentedControl alone writes data-hl-option on each option: its value is asserted, then set aside. It writes dir
/// only when the caller passes Direction, which the app does not, while React writes dir="ltr" from the locale: this lane asserts dir is
/// absent. The difference is an open parity gap, not a match.
/// </summary>
public sealed class BlockParityTests : BunitContext
{
    private static PageScope Scope(string title = "Tasks", string? tree = null, IReadOnlyList<string>? keys = null, string? record = null, string? missing = null) =>
        new("/tasks", title, EventCallback<string>.Empty, tree, keys, record, missing);

    private static readonly BlockPage Views = new("test", [new("views", "layout.views", "Task views", Display: new BlockDisplay([
        new("first", "First", [new("known", "page.header", "Known")]),
        new("second", "Second", [new("missing", "not.registered")])
    ]))], []);

    private static BlockData Data => FixtureApi.Data;
    private static BlockPage Only(BlockPage page, string id) => page with { Blocks = page.Blocks.Where(block => block.Id == id).ToArray() };

    private static Func<RenderFragment, RenderFragment> With<T>(T value) => inner => builder =>
    {
        builder.OpenComponent<CascadingValue<T>>(0);
        builder.AddAttribute(1, "Value", value);
        builder.AddAttribute(2, "ChildContent", inner);
        builder.CloseComponent();
    };

    // Settings open on a section, for nav.shortcuts (settings.sections), people.profile and banner.settings.
    private static Func<RenderFragment, RenderFragment> Settings(string section) =>
        With(new SettingsModel(section, Data.Account, Data.Account.Organizations[0], EventCallback<string>.Empty, EventCallback.Empty));

    private static (BlockPage Page, PageScope Scope, Func<RenderFragment, RenderFragment>? Wrap, string? Select) Case(string name) => name switch
    {
        "list-root" => (Data.CampusTasks, Scope(), null, null),
        "list-place" => (Data.CampusTasks, Scope(tree: "loc", keys: ["North Campus", "North Hall"]), null, null),
        "record" => (Data.CampusTask, Scope(record: "task-3"), null, null),
        "not-found" => (Data.NotFound, Scope(missing: "/nowhere"), null, null),
        "settings-section" => (Data.SettingsPage, Scope(title: "Notifications"), null, null),
        "empty-pane" => (Data.EmptyPane, Scope(), null, null),
        "views-switch" => (Views, Scope(), null, null),
        "list-sys-place" => (Data.CampusTasks, Scope(tree: "sys", keys: ["HVAC"]), null, null),
        "list-loc-branch" => (Data.CampusTasks, Scope(tree: "loc", keys: ["North Campus"]), null, null),
        "settings-sections" => (Data.SettingsNavigation, Scope(), Settings("notifications"), null),
        "profile" => (Data.SettingsProfile, Scope(), Settings("profile"), null),
        "banner-lead" => (Only(Data.Banner, "lead"), Scope(), With(new NavRailModel(Data.Account, Data.Account.Organizations[0].Id, [], "", false,
            EventCallback<string>.Empty, EventCallback<string>.Empty, EventCallback<bool>.Empty)), null),
        "banner-needs" => (Only(Data.Banner, "needs"), Scope(), null, null),
        "banner-panes" => (Only(Data.Banner, "panes"), Scope(), With(new BannerPanes(_ => false, EventCallback<BannerPane>.Empty)), null),
        "banner-settings" => (Only(Data.Banner, "settings"), Scope(), Settings("profile"), null),
        "panel-back" => (Only(Data.EndPanel, "back"), Scope(), With(new PanelBack("Tasks", EventCallback.Empty)), null),
        // Only the strip's leading and trailing slots: the tabs themselves are the platform Tabs, held by its own conformance tests.
        "panel-tabs-slots" => (Only(Data.EndPanel, "tabs"), Scope(), With(new PanelTabs([new("inspector", "Inspector", "info")], "inspector", [new("notes", "Notes", "list")],
            EventCallback<string>.Empty, EventCallback<string>.Empty, EventCallback<string>.Empty, EventCallback.Empty)), ".hl-tabs__leading, .hl-tabs__trailing"),
        _ => throw new ArgumentOutOfRangeException(nameof(name)),
    };

    private static readonly Dictionary<string, string[]> Options = new()
    {
        ["list-root"] = ["list"], ["list-place"] = ["list"], ["list-sys-place"] = ["list"], ["list-loc-branch"] = ["list"], ["views-switch"] = ["first", "second"],
    };

    [Theory]
    [InlineData("list-root")]
    [InlineData("list-place")]
    [InlineData("record")]
    [InlineData("not-found")]
    [InlineData("settings-section")]
    [InlineData("empty-pane")]
    [InlineData("views-switch")]
    [InlineData("list-sys-place")]
    [InlineData("list-loc-branch")]
    [InlineData("settings-sections")]
    [InlineData("profile")]
    [InlineData("banner-lead")]
    [InlineData("banner-needs")]
    [InlineData("banner-panes")]
    [InlineData("banner-settings")]
    [InlineData("panel-back")]
    [InlineData("panel-tabs-slots")]
    public void Emits_the_shared_parity_snapshot(string name)
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        Services.AddSingleton(Data);
        // The people.profile clock: a Tuesday, 11:50 AM in New York (SettingsTests uses the same instant).
        Services.AddSingleton<TimeProvider>(new FixedClock(new DateTimeOffset(2026, 11, 24, 16, 50, 0, TimeSpan.Zero)));
        var (page, scope, wrap, select) = Case(name);
        RenderFragment content = builder =>
        {
            builder.OpenComponent<BlockRegistry>(0);
            builder.AddAttribute(1, "Page", page);
            builder.CloseComponent();
        };
        var view = Render((wrap ?? (inner => inner))(With(scope)(content)));
        var root = view.Nodes.OfType<IElement>().First().Owner!.CreateElement("div");
        var parts = select is null ? view.Nodes.ToArray() : view.Nodes.QuerySelectorAll(select).ToArray<INode>();
        foreach (var node in parts) root.AppendChild(node.Clone());
        Assert.Equal(Options.GetValueOrDefault(name, []), root.QuerySelectorAll(".hl-segmented-control__option").Select(x => x.GetAttribute("data-hl-option")));
        Assert.All(root.QuerySelectorAll(".hl-segmented-control"), control => Assert.False(control.HasAttribute("dir")));
        foreach (var element in root.QuerySelectorAll("*"))
        {
            if (element.ClassList.Contains("hl-segmented-control__option")) element.RemoveAttribute("data-hl-option");
        }
        root.ChildNodes.MarkupMatches(ParityFixture.Read($"blocks/parity/{name}.html").Trim());
    }

    private sealed class FixedClock(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }
}
