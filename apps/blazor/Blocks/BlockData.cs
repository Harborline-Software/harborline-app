using System.Reflection;
using System.Text.Json;
using Microsoft.AspNetCore.Components;

namespace Harborline.App.Blazor.ReferenceHost.Blocks;

public sealed record BlockDefinition(string Id, string Kind, string? Title = null, string[]? Bind = null, JsonElement? Options = null, BlockDisplay? Display = null);
public sealed record BlockDisplay(IReadOnlyList<BlockView>? Views = null, string? Tree = null);
public sealed record BlockView(string Id, string Label, IReadOnlyList<BlockDefinition> Blocks, string? Icon = null);
public sealed record TaskRecord(string Id, string Title, string Status, IReadOnlyList<string> Loc, IReadOnlyList<string> Sys)
{
    /// <summary>The record's keys on a tree: <c>loc</c> or <c>sys</c>.</summary>
    public IReadOnlyList<string> On(string tree) => tree == "sys" ? Sys : Loc;
}
/// <summary>A tree a page's records hang on: its name, and the name of each of its levels from the top.</summary>
public sealed record RecordTree(string Label, IReadOnlyList<string> Levels);
public sealed record BlockPage(string Id, IReadOnlyList<BlockDefinition> Blocks, IReadOnlyList<TaskRecord> Records,
    string? One = null, string? Many = null, IReadOnlyDictionary<string, RecordTree>? Trees = null);
/// <summary>
/// Where a page is: the list's address and name, and the place, record or refused address it shows. The Shell supplies it from
/// the route; Go pushes an address. Mirrors PageScope in apps/react/src/blocks/BlockRegistry.tsx.
/// </summary>
public sealed record PageScope(string Base, string Title, EventCallback<string> Go, string? Tree = null, IReadOnlyList<string>? Keys = null, string? Record = null, string? Missing = null)
{
    public static string PlaceHref(string @base, string tree, IEnumerable<string> keys) => $"{@base}/place/{tree}/{string.Join('/', keys.Select(Uri.EscapeDataString))}";
}

// The nav.rail block's source, the same shape as NavRailModel in apps/react/src/blocks/NavRail.tsx.
/// <summary>An organization the person belongs to, with their photo (a path under the app root, or none) and presence there: online, away, busy or offline.</summary>
public sealed record NavRailOrganization(string Id, string Name, string Mark, IReadOnlyList<string>? Workspaces = null, string? Photo = null, string Presence = "online");
public sealed record NavRailAccount(string Name, string Role, string Initials, string Version, IReadOnlyList<NavRailOrganization> Organizations);
public sealed record NavRailDestination(string Id, string Label);
/// <summary>One step of the Banner's trail (the banner.title block); a step with an address is a link to it.</summary>
public sealed record BannerTrailStep(string Label, string? Href = null);
/// <summary>The banner.title block's source: the trail, the page's initials while the rail shows labels (else null: the tenant leads), the tenant, and Go.</summary>
public sealed record BannerTitleModel(IReadOnlyList<BannerTrailStep> Trail, string? Initials, string TenantMark, string TenantName, EventCallback<string> Go);
/// <summary>The panes the Banner's nav.bar block (banner.panes) switches.</summary>
public enum BannerPane { EndSidebar, BottomPanel, EndPanel }
/// <summary>The nav.bar block's source: whether each pane is open, and the switch.</summary>
public sealed record BannerPanes(Func<BannerPane, bool> Open, EventCallback<BannerPane> Toggle);
/// <summary>One tab of the End panel's tab strip (panel.tabs).</summary>
public sealed record PanelTab(string Id, string Label, string Icon);
/// <summary>The panel.tabs source: the open panels, the current one, the panels the add menu offers, and what each control does.</summary>
public sealed record PanelTabs(IReadOnlyList<PanelTab> Tabs, string? Current, IReadOnlyList<PanelTab> Addable,
    EventCallback<string> Select, EventCallback<string> Add, EventCallback<string> Close, EventCallback ClosePanel);
/// <summary>The rail's source; Shown is whether the rail is shown (hidden, the Banner carries its controls).</summary>
public sealed record NavRailModel(NavRailAccount Account, string OrganizationId, IReadOnlyList<NavRailDestination> Destinations, string ActiveItemId, bool Shown,
    EventCallback<string> Navigate, EventCallback<string> OrganizationChanged, EventCallback<bool> ShownChanged);

public static class BlockData
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private static Stream Open(string name) => Assembly.GetExecutingAssembly().GetManifestResourceStream($"Harborline.App.Blocks.{name}")
        ?? throw new InvalidOperationException($"Missing block resource: {name}");
    private static T Read<T>(string name)
    {
        using var stream = Open($"{name}.json");
        return JsonSerializer.Deserialize<T>(stream, JsonOptions)
            ?? throw new InvalidOperationException($"Invalid block resource: {name}");
    }
    public static IReadOnlyList<string> Kinds { get; } = Read<string[]>("kinds");
    public static BlockPage CampusTasks { get; } = Read<BlockPage>("campus-tasks");
    /// <summary>A Campus task's record page: its title and its details, over the Campus tasks' records.</summary>
    public static BlockPage CampusTask { get; } = Read<BlockPage>("campus-task") with { Records = CampusTasks.Records, Trees = CampusTasks.Trees };
    /// <summary>What an address that names nothing draws: a visible refusal.</summary>
    public static BlockPage NotFound { get; } = Read<BlockPage>("not-found");
    /// <summary>The nav.rail block's layout CSS (shared/blocks/nav-rail.css), the same file React imports.</summary>
    public static string RailCss { get; } = ReadText("nav-rail.css");
    /// <summary>The Banner title block's CSS (shared/blocks/banner-title.css), the same file React imports.</summary>
    public static string BannerTitleCss { get; } = ReadText("banner-title.css");
    /// <summary>The list page head's CSS (shared/blocks/list-head.css), the same file React imports.</summary>
    public static string ListHeadCss { get; } = ReadText("list-head.css");
    /// <summary>The Banner pane switches' CSS (shared/blocks/nav-bar.css), the same file React imports.</summary>
    public static string NavBarCss { get; } = ReadText("nav-bar.css");
    private static string ReadText(string name) { using var reader = new StreamReader(Open(name)); return reader.ReadToEnd(); }
    /// <summary>The Navigation pane's layout: the blocks it holds, drawn by kind like any page.</summary>
    public static BlockPage Navigation { get; } = Read<BlockPage>("navigation");
    /// <summary>The Banner's layout: its page title.</summary>
    public static BlockPage Banner { get; } = Read<BlockPage>("banner");
    /// <summary>The layout of a pane the app has nothing for yet (End sidebar, Bottom panel, an End panel with no declared panel): its empty zone.</summary>
    public static BlockPage EmptyPane { get; } = Read<BlockPage>("empty-pane");
    /// <summary>The End panel's head: its tab strip (panel.tabs).</summary>
    public static BlockPage EndPanel { get; } = Read<BlockPage>("end-panel");
    /// <summary>A pane's layout with its blocks for this rail state: a block whose options.showWhen is rail-hidden draws only while the rail is hidden.</summary>
    public static BlockPage ForRail(BlockPage page, bool railShown) => page with { Blocks = page.Blocks.Where(block => !railShown
        || block.Options is not { ValueKind: JsonValueKind.Object } options || !options.TryGetProperty("showWhen", out var when) || when.GetString() != "rail-hidden").ToArray() };
    /// <summary>The signed-in person and their organizations. No account service exists yet, so this is a fixture shared with React.</summary>
    public static NavRailAccount Account { get; } = Read<NavRailAccount>("account");
}
