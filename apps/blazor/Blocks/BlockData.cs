using System.Reflection;
using System.Text.Json;
using Microsoft.AspNetCore.Components;

namespace Harborline.App.Blazor.ReferenceHost.Blocks;

public sealed record BlockDefinition(string Id, string Kind, string? Title = null, string[]? Bind = null, JsonElement? Options = null, BlockDisplay? Display = null);
public sealed record BlockDisplay(IReadOnlyList<BlockView>? Views = null, string? Tree = null);
public sealed record BlockView(string Id, string Label, IReadOnlyList<BlockDefinition> Blocks, string? Icon = null);
public sealed record TaskRecord(string Id, string Title, string Status, string Loc, string Sys);
public sealed record BlockPage(string Id, IReadOnlyList<BlockDefinition> Blocks, IReadOnlyList<TaskRecord> Records);

// The nav.rail block's source, the same shape as NavRailModel in apps/react/src/blocks/NavRail.tsx.
public sealed record NavRailOrganization(string Id, string Name, string Mark, IReadOnlyList<string>? Workspaces = null);
public sealed record NavRailAccount(string Name, string Role, string Initials, string Version, IReadOnlyList<NavRailOrganization> Organizations);
public sealed record NavRailDestination(string Id, string Label);
/// <summary>One step of the Banner's trail (the nav.shortcuts block bound to banner.title); a step with an id is a link to that item.</summary>
public sealed record BannerTrailStep(string Label, string? Id = null);
/// <summary>The panes the Banner's nav.bar block (banner.panes) switches.</summary>
public enum BannerPane { EndSidebar, BottomPanel, EndPanel }
/// <summary>The nav.bar block's source: whether each pane is open, and the switch.</summary>
public sealed record BannerPanes(Func<BannerPane, bool> Open, EventCallback<BannerPane> Toggle);
public sealed record NavRailModel(NavRailAccount Account, string OrganizationId, IReadOnlyList<NavRailDestination> Destinations, string ActiveItemId, bool Labels,
    EventCallback<string> Navigate, EventCallback<string> OrganizationChanged, EventCallback<bool> LabelsChanged);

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
    /// <summary>The nav.rail block's layout CSS (shared/blocks/nav-rail.css), the same file React imports.</summary>
    public static string RailCss { get; } = ReadText("nav-rail.css");
    /// <summary>The Banner title block's CSS (shared/blocks/nav-shortcuts.css), the same file React imports.</summary>
    public static string ShortcutsCss { get; } = ReadText("nav-shortcuts.css");
    /// <summary>The Banner pane switches' CSS (shared/blocks/nav-bar.css), the same file React imports.</summary>
    public static string NavBarCss { get; } = ReadText("nav-bar.css");
    private static string ReadText(string name) { using var reader = new StreamReader(Open(name)); return reader.ReadToEnd(); }
    /// <summary>The Navigation pane's layout: the blocks it holds, drawn by kind like any page.</summary>
    public static BlockPage Navigation { get; } = Read<BlockPage>("navigation");
    /// <summary>The Banner's layout: its page title.</summary>
    public static BlockPage Banner { get; } = Read<BlockPage>("banner");
    /// <summary>The layout of a pane the app has nothing for yet (End sidebar, Bottom panel, an End panel with no declared panel): its empty zone.</summary>
    public static BlockPage EmptyPane { get; } = Read<BlockPage>("empty-pane");
    /// <summary>The signed-in person and their organizations. No account service exists yet, so this is a fixture shared with React.</summary>
    public static NavRailAccount Account { get; } = Read<NavRailAccount>("account");
}
