using System.Net.Http.Json;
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
/// <summary>CurrentOrganizationId: the organization the API has current for this session, on the account it serves.</summary>
public sealed record NavRailAccount(string Name, string Role, string Initials, string Version, IReadOnlyList<NavRailOrganization> Organizations, NavRailProfile? Profile = null, string? CurrentOrganizationId = null);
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
    EventCallback<string> Select, EventCallback<string> Add, EventCallback<string> Close, EventCallback ClosePanel);
/// <summary>The rail's source; Shown is whether the rail is shown (hidden, the Banner carries its controls).</summary>
/// <summary>OpenSettings opens a Settings section (the account menu's Your profile, Settings, Help and About).</summary>
/// <summary>Phone: a phone's window (640px or narrower), where the rail is the prototype's bottom tab bar.</summary>
/// <summary>Admin: whether the active navigation offers admin-authorization; the account menu offers Admin settings only then.</summary>
public sealed record NavRailModel(NavRailAccount Account, string OrganizationId, IReadOnlyList<NavRailDestination> Destinations, string ActiveItemId, bool Shown,
    EventCallback<string> Navigate, EventCallback<string> OrganizationChanged, EventCallback<bool> ShownChanged, EventCallback<string> OpenSettings = default, bool Phone = false, bool Admin = false);

// The settings catalogue as the API serves it, the same shape as SettingsCatalogue in apps/react/src/blocks/Settings.tsx; Footer is a
// line under the sections, when the API gives one.
public sealed record SettingsSection(string Id, string Label, string Icon, string Hue, string? Href = null)
{
    public string Address => Href ?? $"/settings/{Id}";
}
public sealed record SettingsGroup(string Label, IReadOnlyList<string> Sections);
public sealed record SettingsData(string Label, string? Footer, IReadOnlyList<SettingsGroup> Groups, IReadOnlyList<SettingsSection> Sections, IReadOnlyDictionary<string, string> Icons)
{
    public SettingsSection? Section(string? id) => Sections.FirstOrDefault(section => section.Id == id);
    public string Icon(string name) => Icons.TryGetValue(name, out var d) ? d : Icons["list"];
}
/// <summary>The open section, the person and their organization, and where a link or the close goes. The Shell supplies it while Settings is open.</summary>
/// <summary>Admin: whether the active navigation offers admin-authorization; the Admin settings section shows only then.</summary>
public sealed record SettingsModel(string Section, NavRailAccount Account, NavRailOrganization Organization, EventCallback<string> Go, EventCallback Close, bool Admin = false);
/// <summary>The chrome a pane's blocks answer to: whether the rail shows, whether Settings is open, and whether the window is a phone's.</summary>
public sealed record ChromeState(bool RailShown, bool Settings, bool Phone = false);

/// <summary>What the API mock node serves the app: every page it draws by id, the settings catalogue and the account.</summary>
public sealed record BlockDataSet(IReadOnlyDictionary<string, BlockPage> Pages, SettingsData Settings, NavRailAccount Account);

public interface IMockDataClient
{
    Task<BlockDataSet> ReadAsync(CancellationToken cancellationToken = default);
    /// <summary>Makes an organization current through the API; answers with the account it set.</summary>
    Task<NavRailAccount> SwitchOrganizationAsync(string organizationId, CancellationToken cancellationToken = default);
}

/// <summary>
/// The API mock node's block data routes (harborline-api apps/local-node-host/MockData). Mirrors createMockDataClient in
/// apps/react/src/blocks/blockData.ts.
/// </summary>
public sealed class HttpMockDataClient(HttpClient http) : IMockDataClient
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    /// <summary>Every page the app draws, by id.</summary>
    public static readonly IReadOnlyList<string> PageIds = ["todo.list", "todo.record", "not-found", "navigation", "banner", "empty-pane", "end-panel",
        "end-sidebar", "settings-navigation", "settings.profile", "settings.section"];

    public async Task<BlockDataSet> ReadAsync(CancellationToken cancellationToken = default)
    {
        var pages = Task.WhenAll(PageIds.Select(id => SendAsync<BlockPage>(HttpMethod.Get, $"pages/{Uri.EscapeDataString(id)}", null, cancellationToken)));
        var settings = SendAsync<SettingsData>(HttpMethod.Get, "pages/settings", null, cancellationToken);
        var account = SendAsync<NavRailAccount>(HttpMethod.Get, "account", null, cancellationToken);
        await Task.WhenAll(pages, settings, account);
        return new(PageIds.Zip(pages.Result).ToDictionary(pair => pair.First, pair => pair.Second), settings.Result, account.Result);
    }

    public Task<NavRailAccount> SwitchOrganizationAsync(string organizationId, CancellationToken cancellationToken = default) =>
        SendAsync<NavRailAccount>(HttpMethod.Put, "account/current-organization", JsonContent.Create(new { organizationId }), cancellationToken);

    private async Task<T> SendAsync<T>(HttpMethod method, string path, HttpContent? content, CancellationToken cancellationToken)
    {
        var name = $"{method.Method} /api/local-node/{path}";
        using var request = new HttpRequestMessage(method, $"api/local-node/{path}") { Content = content };
        HttpResponseMessage response;
        try { response = await http.SendAsync(request, cancellationToken); }
        catch (HttpRequestException error) { throw new HttpRequestException($"{name} failed: {error.Message}", error); }
        // HttpClient's timeout surfaces as a cancellation; only a cancellation the caller asked for (a disposed circuit) stays one.
        catch (TaskCanceledException error) when (!cancellationToken.IsCancellationRequested) { throw new HttpRequestException($"{name} failed: {error.Message}", error); }
        using (response)
        {
            if (!response.IsSuccessStatusCode)
                throw new HttpRequestException($"{name} answered {(int)response.StatusCode}", null, response.StatusCode);
            return await response.Content.ReadFromJsonAsync<T>(JsonOptions, cancellationToken)
                ?? throw new InvalidOperationException($"{name} answered no body");
        }
    }
}

/// <summary>
/// Told when an organization switch has passed the latest-switch check, just before its account is installed, under the same lock. The
/// host registers NoAccountInstallObserver; a test registers its own to interleave concurrent switches at that point.
/// </summary>
public interface IAccountInstallObserver
{
    void Installing(NavRailAccount account);
}

public sealed class NoAccountInstallObserver : IAccountInstallObserver
{
    public void Installing(NavRailAccount account) { }
}

/// <summary>
/// Makes an organization current through the API and installs the account it answers with, so a circuit that starts later (a reload)
/// opens in it, as the API's session does. Only the latest switch's answer is installed: the switch number, the latest-switch check and
/// the install share one lock, so a newer switch from another circuit cannot start or install between the check and the install.
/// </summary>
public sealed class OrganizationSwitcher(IMockDataClient client, IAccountInstallObserver observer)
{
    private readonly Lock gate = new();
    private int switches;

    public async Task<NavRailAccount> SwitchAsync(string organizationId, CancellationToken cancellationToken = default)
    {
        int mine;
        lock (gate) mine = ++switches;
        var account = await client.SwitchOrganizationAsync(organizationId, cancellationToken);
        lock (gate)
        {
            if (mine == switches)
            {
                observer.Installing(account);
                BlockData.InstallAccount(account);
            }
        }
        return account;
    }
}

/// <summary>
/// Reads the pages, settings catalogue and account from the API mock node and installs them (BlockData.Install), once: every boot awaits
/// the same read. A read that failed is made again by the next boot (a reload), as a React reload reads again.
/// </summary>
public sealed class BlockDataBoot(IMockDataClient client, IAccountInstallObserver observer)
{
    private readonly Lock gate = new();
    private Task? read;

    public Task ReadyAsync()
    {
        lock (gate)
        {
            if (read is null || read.IsFaulted || read.IsCanceled) read = ReadAndInstallAsync();
            return read;
        }
    }

    private async Task ReadAndInstallAsync() => BlockData.Install(await client.ReadAsync(), new OrganizationSwitcher(client, observer));
}

/// <summary>
/// The block kinds and stylesheets the host ships, and the pages, settings catalogue and account the API mock node serves, installed
/// once by BlockDataBoot, before Boot.razor draws the shell. Mirrors apps/react/src/blocks/blockData.ts.
/// </summary>
public static class BlockData
{
    private static Stream Open(string name) => Assembly.GetExecutingAssembly().GetManifestResourceStream($"Harborline.App.Blocks.{name}")
        ?? throw new InvalidOperationException($"Missing block resource: {name}");
    private static string ReadText(string name) { using var reader = new StreamReader(Open(name)); return reader.ReadToEnd(); }
    public static IReadOnlyList<string> Kinds { get; } = JsonSerializer.Deserialize<string[]>(ReadText("kinds.json"))
        ?? throw new InvalidOperationException("Invalid block resource: kinds");
    /// <summary>The nav.rail block's layout CSS (shared/blocks/nav-rail.css), the same file React imports.</summary>
    public static string RailCss { get; } = ReadText("nav-rail.css");
    /// <summary>The Banner title block's CSS (shared/blocks/banner-title.css), the same file React imports.</summary>
    public static string BannerTitleCss { get; } = ReadText("banner-title.css");
    /// <summary>The list page head's CSS (shared/blocks/list-head.css), the same file React imports.</summary>
    public static string ListHeadCss { get; } = ReadText("list-head.css");
    /// <summary>The Banner pane switches' CSS (shared/blocks/nav-bar.css), the same file React imports.</summary>
    public static string NavBarCss { get; } = ReadText("nav-bar.css");
    /// <summary>The Settings CSS (shared/blocks/settings.css), the same file React imports.</summary>
    public static string SettingsCss { get; } = ReadText("settings.css");

    private static OrganizationSwitcher? switcher;

    /// <summary>Installs what the API served, and the switcher organization switches go through; BlockDataBoot calls it.</summary>
    public static void Install(BlockDataSet data, OrganizationSwitcher through)
    {
        CampusTasks = data.Pages["todo.list"];
        CampusTask = data.Pages["todo.record"] with { Records = CampusTasks.Records, Trees = CampusTasks.Trees };
        NotFound = data.Pages["not-found"];
        Navigation = data.Pages["navigation"];
        Banner = data.Pages["banner"];
        EmptyPane = data.Pages["empty-pane"];
        EndPanel = data.Pages["end-panel"];
        EndSidebar = data.Pages["end-sidebar"];
        SettingsNavigation = data.Pages["settings-navigation"];
        SettingsProfile = data.Pages["settings.profile"];
        SettingsPage = data.Pages["settings.section"];
        Settings = data.Settings;
        Account = data.Account;
        switcher = through;
    }

    internal static void InstallAccount(NavRailAccount account) => Account = account;

    /// <summary>Makes an organization current through the API (OrganizationSwitcher); answers with the account it set.</summary>
    public static Task<NavRailAccount> SwitchOrganizationAsync(string organizationId, CancellationToken cancellationToken = default) =>
        (switcher ?? throw new InvalidOperationException("No block data is installed.")).SwitchAsync(organizationId, cancellationToken);

    public static BlockPage CampusTasks { get; private set; } = null!;
    /// <summary>A Campus task's record page: its title and its details, over the Campus tasks' records.</summary>
    public static BlockPage CampusTask { get; private set; } = null!;
    /// <summary>What an address that names nothing draws: a visible refusal.</summary>
    public static BlockPage NotFound { get; private set; } = null!;
    /// <summary>The Navigation pane's layout: the blocks it holds, drawn by kind like any page.</summary>
    public static BlockPage Navigation { get; private set; } = null!;
    /// <summary>The Banner's layout: its page title.</summary>
    public static BlockPage Banner { get; private set; } = null!;
    /// <summary>The layout of a pane the app has nothing for yet (End sidebar, Bottom panel, an End panel with no declared panel): its empty zone.</summary>
    public static BlockPage EmptyPane { get; private set; } = null!;
    /// <summary>The End panel's head: its tab strip (panel.tabs).</summary>
    public static BlockPage EndPanel { get; private set; } = null!;
    /// <summary>The End sidebar's layout: a phone's Back row and its empty zone.</summary>
    public static BlockPage EndSidebar { get; private set; } = null!;
    /// <summary>The settings sections, their groups, icons and hues.</summary>
    public static SettingsData Settings { get; private set; } = null!;
    /// <summary>The Navigation pane's layout while Settings is open: the settings sections.</summary>
    public static BlockPage SettingsNavigation { get; private set; } = null!;
    /// <summary>Settings, Your profile: the profile card and the Pilot group.</summary>
    public static BlockPage SettingsProfile { get; private set; } = null!;
    /// <summary>A Settings section that is not built yet: its heading and an empty state.</summary>
    public static BlockPage SettingsPage { get; private set; } = null!;
    /// <summary>The signed-in person, their organizations and the current one.</summary>
    public static NavRailAccount Account { get; private set; } = null!;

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
}
