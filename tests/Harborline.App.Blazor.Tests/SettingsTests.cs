using AngleSharp.Dom;
using Bunit;
using Bunit.TestDoubles;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Microsoft.AspNetCore.Components;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

/// <summary>
/// Settings, after the DES-0008 prototype (app.js meMenu, setNav, setCrumbs, banner.settings, closeSettings, personHero). Settings
/// opens only from the account menu, Ctrl+, and its own address; it is never a rail destination. Expected text is the prototype's.
/// Mirrors apps/react/src/__tests__/settings.test.tsx.
/// </summary>
public sealed class SettingsTests : BunitContext
{
    [Fact]
    public void The_Settings_close_control_renders_in_a_platform_Tooltip() =>
        Assert.NotNull(RenderShell("http://localhost/settings/profile").Find(".hl-tooltip__trigger button[aria-label='Close settings']"));

    [Fact]
    public void Profile_and_form_sections_render_in_platform_cards()
    {
        var shell = RenderShell("http://localhost/settings/profile");
        Assert.NotNull(shell.Find("[data-block-kind='people.profile'] .hl-card"));
    }

    [Fact]
    public void Form_sections_render_in_platform_cards() =>
        Assert.NotNull(RenderShell("http://localhost/settings/profile").Find("[data-block-kind='form.section'] .hl-card"));

    [Fact]
    public void Settings_blocks_emit_the_shared_card_wrapper_contract()
    {
        var shell = RenderShell("http://localhost/settings/profile");
        foreach (var kind in new[] { "people.profile", "form.section" })
        {
            var card = shell.Find($"[data-block-kind='{kind}'] .hl-card");
            Assert.Equal(["hl-card happ-setcard", "outlined", "md", "vertical", "false"],
                new[] { "class", "data-hl-variant", "data-hl-padding", "data-hl-orientation", "data-hl-separators" }.Select(card.GetAttribute));
        }
    }

    [Fact]
    public void Settings_is_never_listed_in_the_rail()
    {
        var shell = RenderShell();
        Assert.Equal(["Home", "Assets", "Run report", "Tasks"], shell.FindAll("[data-pane='navigation'] a").Select(link => link.TextContent));
    }

    [Theory]
    [InlineData("Settings")]
    [InlineData("Your profile")]
    public void The_account_menu_item_opens_Your_profile(string name)
    {
        var shell = RenderShell("http://localhost/tasks");
        shell.Find(".happ-rail__me button.hl-user-menu__trigger").Click();
        shell.FindAll(".hl-user-menu__item").First(item => item.TextContent.StartsWith(name, StringComparison.Ordinal)).Click();
        Assert.Equal("/settings/profile", Path());
    }

    [Fact]
    public async Task Ctrl_comma_opens_Settings()
    {
        var shell = RenderShell("http://localhost/tasks");
        await shell.InvokeAsync(() => shell.Instance.OpenSettingsByKey());
        Assert.Equal("/settings/profile", Path());
    }

    [Fact]
    public void The_rail_gives_way_to_the_settings_sections_in_the_prototype_groups_and_order()
    {
        var shell = RenderShell("http://localhost/settings/profile");
        IElement Nav() => shell.Find("[data-pane='navigation']");
        Assert.Equal("settings", shell.Find(".hl-app-shell").GetAttribute("data-rail-mode"));
        Assert.Null(Nav().QuerySelector(".happ-rail"));
        Assert.Equal("/", Nav().QuerySelector("input[type=search][aria-label='Search settings']")!.GetAttribute("aria-keyshortcuts"));
        Assert.Equal([
            ("You", new[] { "Your profile", "Security", "Notifications", "Pilot", "Appearance", "Language and region" }),
            ("Workspace", new[] { "Rail and layout", "Context menu", "Time Machine and compare", "Nodes and connection" }),
            ("Help", new[] { "Help", "About" }),
            ("Organization", new[] { "Admin settings" }),
        ], Nav().QuerySelectorAll("[role=group]").Select(group => (group.GetAttribute("aria-label")!, group.QuerySelectorAll("a").Select(link => link.TextContent).ToArray())));
        Assert.Equal("page", Nav().QuerySelectorAll("a").Single(link => link.TextContent == "Your profile").GetAttribute("aria-current"));
        Assert.Equal("/admin-authorization", Nav().QuerySelectorAll("a").Single(link => link.TextContent == "Admin settings").GetAttribute("href"));
        // Nothing in Settings saves through the API yet, so the API serves no footer and the sections make no saving claim.
        Assert.Empty(Nav().QuerySelectorAll(".happ-setnav__f"));
        Assert.DoesNotContain("Changes save", Nav().TextContent, StringComparison.Ordinal);
        Nav().QuerySelectorAll("a").Single(link => link.TextContent == "Security").Click();
        Assert.Equal("/settings/security", Path());
        Assert.Equal("Security", shell.Find("[data-pane='main'] h1").TextContent);
        Assert.NotNull(shell.Find("[data-pane='main'] .hl-empty-state"));
    }

    [Fact]
    public async Task The_Banner_reads_Settings_then_Your_profile_and_the_destinations_pane_switches_and_End_panel_hide()
    {
        var shell = RenderShell("http://localhost/settings/profile");
        Assert.Equal(["Settings", "Your profile"], Crumbs(shell));
        Assert.Equal("/settings/profile", shell.Find("[data-pane='banner'] a.hl-breadcrumb__link").GetAttribute("href"));
        Assert.NotNull(shell.Find("[data-pane='banner'] .happ-crumbs__tile"));
        Assert.Equal(["See how others see you", "Close settings"], shell.FindAll("[data-pane='banner'] button").Select(button => button.GetAttribute("aria-label") ?? button.TextContent));
        Assert.Empty(shell.FindAll("[data-pane='end-panel']"));
        await shell.InvokeAsync(() => shell.Instance.TogglePaneByKey("end-panel"));
        Assert.Empty(shell.FindAll("[data-pane='end-panel']"));
    }

    [Fact]
    public async Task Close_and_Escape_go_back_to_the_page_Settings_opened_from()
    {
        var shell = RenderShell("http://localhost/tasks");
        await shell.InvokeAsync(() => shell.Instance.OpenSettingsByKey());
        shell.Find("[data-pane='banner'] button[aria-label='Close settings']").Click();
        Assert.Equal("/tasks", Path());
        await shell.InvokeAsync(() => shell.Instance.OpenSettingsByKey());
        await shell.InvokeAsync(() => shell.Instance.EscapeByKey());
        Assert.Equal("/tasks", Path());
        Assert.Equal(["Tasks"], Crumbs(shell));
    }

    [Fact]
    public async Task Back_to_Settings_after_closing_it_still_closes_to_the_page_it_opened_from()
    {
        var shell = RenderShell("http://localhost/tasks");
        var navigation = Services.GetRequiredService<BunitNavigationManager>();
        await shell.InvokeAsync(() => shell.Instance.OpenSettingsByKey());
        var settingsEntry = navigation.History.First(entry => entry.Uri.EndsWith("/settings/profile", StringComparison.Ordinal));
        shell.Find("[data-pane='banner'] button[aria-label='Close settings']").Click();
        Assert.Equal("/tasks", Path());
        // Back: the browser restores the Settings entry with the state it was pushed with.
        navigation.NavigateTo("http://localhost/settings/profile", new NavigationOptions { HistoryEntryState = settingsEntry.Options.HistoryEntryState });
        await shell.InvokeAsync(() => shell.Instance.EscapeByKey());
        Assert.Equal("/tasks", Path());
    }

    [Fact]
    public async Task A_reload_on_Settings_still_closes_to_the_page_Settings_opened_from()
    {
        // The reloaded entry keeps the state it was pushed with; the shell reads it back on load.
        var shell = RenderShell("http://localhost/settings/profile", historyEntryState: "/tasks");
        await shell.InvokeAsync(() => shell.Instance.EscapeByKey());
        Assert.Equal("/tasks", Path());
    }

    [Fact]
    public void Your_profile_draws_the_account_fixture_name_role_organization_hours_Out_of_office_and_Pilot()
    {
        Services.AddSingleton<TimeProvider>(new FixedClock(new DateTimeOffset(2026, 11, 24, 16, 50, 0, TimeSpan.Zero))); // a Tuesday, 11:50 AM in New York
        var shell = RenderShell("http://localhost/settings/profile");
        IElement Card() => shell.Find("[data-block-kind='people.profile']");
        Assert.Equal("Morgan Ortiz", Card().QuerySelector("h1")!.TextContent);
        Assert.Contains("Your profile", Card().TextContent, StringComparison.Ordinal);
        Assert.Contains("Facilities manager · Meridian Campus Group", Card().TextContent, StringComparison.Ordinal);
        Assert.Contains("Working now", Card().TextContent, StringComparison.Ordinal);
        Assert.Contains("Name, role and organization come from Meridian Campus Group.", Card().TextContent, StringComparison.Ordinal);
        Assert.Equal(["Local time", "Hours", "Site", "Here for"], Card().QuerySelectorAll("dt").Select(term => term.TextContent));
        Assert.Equal(["11:50 AM", "7 AM–3:30 PM", "Shenandoah Residential Campus", "7 yrs"], Card().QuerySelectorAll("dd b").Select(value => value.TextContent));
        Assert.Contains("Mon–Fri", Card().TextContent, StringComparison.Ordinal);
        Assert.Equal("11:50 AM", Card().QuerySelector(".happ-hero__now")!.TextContent);
        Assert.Equal(["Change photo", "Remove", "Customize"], Card().QuerySelectorAll(".happ-hero__acts button").Select(button => button.TextContent));
        IElement Away() => shell.Find("[data-block-kind='people.profile'] input[role=switch]");
        Assert.Equal("sl-prof-ooo", Away().GetAttribute("aria-labelledby"));
        Assert.False(Away().HasAttribute("checked"));
        Away().Change(true);
        Assert.True(Away().HasAttribute("checked"));
        IElement Pilot() => shell.Find("[data-block-kind='form.section']");
        Assert.Equal("Pilot", Pilot().QuerySelector("h2")!.TextContent);
        shell.Find("[data-block-kind='form.section'] input").Input("Mo");
        Assert.Contains("“Morning, Mo.”", Pilot().TextContent, StringComparison.Ordinal);
    }

    [Fact]
    public void The_large_avatar_has_the_presence_ring_and_dot()
    {
        var avatar = RenderShell("http://localhost/settings/profile").Find("[data-block-kind='people.profile'] .happ-av");
        Assert.Contains("happ-av--ring", avatar.ClassList);
        Assert.Contains(".happ-av--ring { box-shadow: 0 0 0 4px", BlockData.SettingsCss, StringComparison.Ordinal);
        Assert.Equal("xl", avatar.GetAttribute("data-size"));
        Assert.NotNull(avatar.QuerySelector(".hl-avatar__presence"));
    }

    // P8: the account menu advertises Ctrl+/ for Help and keyboard shortcuts (the prototype's shortcut list: Ctrl / "This list").
    [Fact]
    public async Task Ctrl_slash_opens_Help_and_keyboard_shortcuts()
    {
        var shell = RenderShell("http://localhost/tasks");
        await shell.InvokeAsync(() => shell.Instance.OpenShortcutsByKey());
        Assert.Equal("/settings/shortcuts", Path());
        Assert.Equal(["Settings", "Help"], Crumbs(shell));
    }

    // P8: viewport.js routes no pane shortcut while Settings is open, so the Shell tells it when Settings opens and closes.
    [Fact]
    public async Task The_Shell_tells_viewport_js_when_Settings_opens_and_closes()
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        var viewport = JSInterop.SetupModule("./viewport.js");
        viewport.Setup<double>("watchWidth", _ => true).SetResult(1400);
        Services.GetRequiredService<NavigationManager>().NavigateTo("http://localhost/tasks");
        var shell = Render<Shell>();
        bool[] Sent() => viewport.Invocations["settingsOpen"].Select(call => (bool)call.Arguments[0]!).ToArray();
        shell.WaitForAssertion(() => Assert.Equal([false], Sent()));
        await shell.InvokeAsync(() => shell.Instance.OpenSettingsByKey());
        shell.WaitForAssertion(() => Assert.Equal([false, true], Sent()));
        await shell.InvokeAsync(() => shell.Instance.EscapeByKey());
        shell.WaitForAssertion(() => Assert.Equal([false, true, false], Sent()));
    }

    // S3: each Settings part drawn without Settings open names itself, the same note in both hosts; form.section still draws its group.
    [Theory]
    [InlineData("nav", "settings.nav has no settings source")]
    [InlineData("bar", "banner.settings has no settings source")]
    [InlineData("profile", "people.profile has no person source")]
    public void A_part_without_Settings_open_is_a_note_naming_it(string part, string note)
    {
        Services.AddSingleton(FixtureApi.Data);
        var settings = Render<Settings>(p => p.Add(x => x.Part, part));
        Assert.Equal(note, settings.Find("[role=note]").TextContent);
    }

    [Fact]
    public void Emits_the_shared_form_section_markup()
    {
        Services.AddSingleton(FixtureApi.Data);
        var options = System.Text.Json.JsonDocument.Parse("""{"rows":[{"row":"prof-call","label":"What Pilot calls you","says":"“Morning, {pilotName}.”","control":"profCall"},{"row":"other","label":"Other","says":"","control":"other"}]}""").RootElement;
        var settings = Render<Settings>(p => p.Add(x => x.Part, "form").Add(x => x.Block, new BlockDefinition("pilot", "form.section", "Pilot", Options: options)));
        settings.Find("section").MarkupMatches(ParityFixture.Read("form-section.html"));
    }

    [Fact]
    public void Form_section_without_Settings_open_draws_its_titled_group()
    {
        Services.AddSingleton(FixtureApi.Data);
        var settings = Render<Settings>(p => p.Add(x => x.Part, "form").Add(x => x.Block, new BlockDefinition("pilot", "form.section", "Pilot")));
        Assert.Equal("Pilot", settings.Find("h2").TextContent);
    }

    [Fact]
    public void An_icon_settings_json_does_not_name_falls_back_to_the_list_icon() =>
        Assert.Equal("M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01", FixtureApi.Data.Settings.Icon("no-such-icon"));

    private IRenderedComponent<Shell> RenderShell(string? address = null, string? historyEntryState = null)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1400);
        if (address is not null) Services.GetRequiredService<NavigationManager>().NavigateTo(address, new NavigationOptions { HistoryEntryState = historyEntryState });
        var shell = Render<Shell>();
        shell.WaitForAssertion(() => Assert.NotNull(shell.Find("[data-pane='banner'] nav[aria-label='You are here']")));
        return shell;
    }

    private string Path() => new Uri(Services.GetRequiredService<NavigationManager>().Uri).AbsolutePath;
    private static string[] Crumbs(IRenderedComponent<Shell> shell) => shell.FindAll("[data-pane='banner'] :is(.hl-breadcrumb__link,.hl-breadcrumb__text)").Select(step => step.TextContent).ToArray();

    private sealed class FixedClock(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }
}
