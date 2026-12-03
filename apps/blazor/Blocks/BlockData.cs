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
public sealed record NavRailAccount(string Name, string Role, string Initials, string Version, IReadOnlyList<NavRailOrganization> Organizations, NavRailProfile? Profile = null);
/// <summary>The person's working profile (Settings, Your profile): team, site, start date, time zone, hours (HH:MM), working days (0 is Sunday), and what Pilot calls them.</summary>
public sealed record NavRailProfile(string Team, string Site, string Started, string TimeZone, string From, string To, IReadOnlyList<int> Days, string Call, string Hue);
public sealed record NavRailDestination(string Id, string Label);
/// <summary>One step of the Banner's trail (the banner.title block); a step with an address is a link to it.</summary>
public sealed record BannerTrailStep(string Label, string? Href = null);
/// <summary>
/// The banner.title block's source: the trail, the page's initials while the rail shows labels (else null: the tenant leads), the tenant, and Go.
/// Tile, while Settings is open: the section's icon path and hue, drawn as the prototype's set-tile in place of the tenant.
/// </summary>
public sealed record BannerTitleModel(IReadOnlyList<BannerTrailStep> Trail, string? Initials, string TenantMark, string TenantName, EventCallback<string> Go, SettingsTile? Tile = null);
public sealed record SettingsTile(string Icon, string Hue);
/// <summary>The panes the Banner's nav.bar block (banner.panes) switches.</summary>
public enum BannerPane { EndSidebar, BottomPanel, EndPanel }
/// <summary>The nav.bar block's source: whether each pane is open, and the switch. Phone drops the Bottom panel switch, as the prototype does at 640px and below.</summary>
public sealed record BannerPanes(Func<BannerPane, bool> Open, EventCallback<BannerPane> Toggle, bool Phone = false);
/// <summary>panel.back's source on a phone: the page a push sheet goes back to, and what Back does.</summary>
public sealed record PanelBack(string Label, EventCallback Back);
/// <summary>One tab of the End panel's tab strip (panel.tabs).</summary>
public sealed record PanelTab(string Id, string Label, string Icon);
/// <summary>The panel.tabs source: the open panels, the current one, the panels the add menu offers, and what each control does.</summary>
public sealed record PanelTabs(IReadOnlyList<PanelTab> Tabs, string? Current, IReadOnlyList<PanelTab> Addable,
    EventCallback<string> Select, EventCallback<string> Add, EventCallback<string> Close, EventCallback ClosePanel, RenderFragment? Content = null);
/// <summary>The rail's source; Shown is whether the rail is shown (hidden, the Banner carries its controls).</summary>
/// <summary>OpenSettings opens a Settings section (the account menu's Your profile, Settings, Help and About).</summary>
/// <summary>Phone: a phone's window (640px or narrower), where the rail is the prototype's bottom tab bar.</summary>
/// <summary>Admin: whether the active navigation offers admin-authorization; the account menu offers Admin settings only then.</summary>
public sealed record NavRailModel(NavRailAccount Account, string OrganizationId, IReadOnlyList<NavRailDestination> Destinations, string ActiveItemId, bool Shown,
    EventCallback<string> Navigate, EventCallback<string> OrganizationChanged, EventCallback<bool> ShownChanged, EventCallback<string> OpenSettings = default, bool Phone = false, bool Admin = false);

// Settings (shared/blocks/settings.json), the same shape as SETTINGS in apps/react/src/blocks/Settings.tsx.
public sealed record SettingsSection(string Id, string Label, string Icon, string Hue, string? Href = null)
{
    public string Address => Href ?? $"/settings/{Id}";
}
public sealed record SettingsGroup(string Label, IReadOnlyList<string> Sections);
public sealed record SettingsData(string Label, string Footer, IReadOnlyList<SettingsGroup> Groups, IReadOnlyList<SettingsSection> Sections, IReadOnlyDictionary<string, string> Icons)
{
    public SettingsSection? Section(string? id) => Sections.FirstOrDefault(section => section.Id == id);
    public string Icon(string name) => Icons.TryGetValue(name, out var d) ? d : Icons["list"];
}
/// <summary>The open section, the person and their organization, and where a link or the close goes. The Shell supplies it while Settings is open.</summary>
/// <summary>Admin: whether the active navigation offers admin-authorization; the Admin settings section shows only then.</summary>
public sealed record SettingsModel(string Section, NavRailAccount Account, NavRailOrganization Organization, EventCallback<string> Go, EventCallback Close, bool Admin = false);
/// <summary>The chrome a pane's blocks answer to: whether the rail shows, whether Settings is open, and whether the window is a phone's.</summary>
public sealed record ChromeState(bool RailShown, bool Settings, bool Phone = false);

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
    /// <summary>The End sidebar's layout: a phone's Back row and its empty zone.</summary>
    public static BlockPage EndSidebar { get; } = Read<BlockPage>("end-sidebar");
    /// <summary>
    /// A pane's layout with its blocks for this chrome, by options.showWhen: always; settings (only while Settings is open); rail-hidden
    /// (only while the rail is hidden, outside Settings); phone or wide (only at or only above the prototype's 640px phone width, outside
    /// Settings); none (outside Settings). Mirrors forChrome in apps/react/src/blocks/BlockRegistry.tsx.
    /// </summary>
    public static BlockPage ForChrome(BlockPage page, ChromeState chrome) => page with { Blocks = page.Blocks.Where(block =>
    {
        var when = block.Options is { ValueKind: JsonValueKind.Object } options && options.TryGetProperty("showWhen", out var value) ? value.GetString() : null;
        if (when == "always") return true;
        if (when == "settings" || chrome.Settings) return when == "settings" && chrome.Settings;
        return when switch { "rail-hidden" => !chrome.RailShown, "phone" => chrome.Phone, "wide" => !chrome.Phone, _ => true };
    }).ToArray() };
    /// <summary>The settings sections, their groups, icons and hues.</summary>
    public static SettingsData Settings { get; } = Read<SettingsData>("settings");
    /// <summary>The Navigation pane's layout while Settings is open: the settings sections.</summary>
    public static BlockPage SettingsNavigation { get; } = Read<BlockPage>("settings-navigation");
    /// <summary>Settings, Your profile: the profile card and the Pilot group.</summary>
    public static BlockPage SettingsProfile { get; } = Read<BlockPage>("settings-profile");
    /// <summary>A Settings section that is not built yet: its heading and an empty state.</summary>
    public static BlockPage SettingsPage { get; } = Read<BlockPage>("settings-section");
    /// <summary>The Settings CSS (shared/blocks/settings.css), the same file React imports.</summary>
    public static string SettingsCss { get; } = ReadText("settings.css");
    /// <summary>The signed-in person and their organizations. No account service exists yet, so this is a fixture shared with React.</summary>
    public static NavRailAccount Account { get; } = Read<NavRailAccount>("account");
}
