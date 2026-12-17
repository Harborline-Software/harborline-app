using System.Net;
using System.Text;
using System.Text.Json;
using Bunit;
using Bunit.TestDoubles;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.App.Blazor.ReferenceHost.Workshop;
using Harborline.UIAdapters.Blazor;
using Harborline.UIAdapters.Blazor.Browser;
using Harborline.UIAdapters.Blazor.Components.DataDisplay;
using Harborline.UIAdapters.Blazor.Components.Layout;
using Microsoft.AspNetCore.Components;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

public sealed class PackNavigationTests : BunitContext
{
    [Theory]
    [InlineData("admin-forms")]
    [InlineData("admin-reports")]
    [InlineData("admin-views")]
    [InlineData("admin-data-exchange")]
    [InlineData("admin-scheduling")]
    public void Retired_routes_are_refused_as_not_found_when_navigation_seed_is_unconfigured(string item)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IMediaQueryObserver>(new Media());
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        var navigation = Services.GetRequiredService<NavigationManager>();
        navigation.NavigateTo($"http://localhost/{item}");
        var shell = Render<Shell>();
        shell.WaitForAssertion(() => Assert.Equal($"route.not_found: Nothing is at /{item}", shell.Find("main [role='note']").TextContent));
        Assert.Equal("Not found", shell.Find("main h1").TextContent.Trim());
        Assert.Equal($"/{item}", new Uri(navigation.Uri).AbsolutePath);
        Assert.Empty(shell.FindAll("[role=grid]"));
        Assert.Equal(["/", "/assets", "/run-report", "/tasks"],
            shell.FindAll("[data-pane='navigation'] a").Select(link => link.GetAttribute("href")));
    }

    private static string WorkshopFixture => ReadFixture("workshop-navigation.json");
    private static string AccessFirstFixture
    {
        get
        {
            var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
            var workshop = JsonSerializer.Deserialize<PackNavigationResponse>(WorkshopFixture, options)!;
            var access = JsonSerializer.Deserialize<PackNavigationResponse>(ReadFixture("access-navigation.json"), options)!;
            return JsonSerializer.Serialize(workshop with { Pack = workshop.Pack! with { SeedWorkspaces = [.. access.Pack!.SeedWorkspaces, .. workshop.Pack!.SeedWorkspaces] } }, options);
        }
    }
    private static readonly (string Id, string Label)[] WorkshopItems =
    [
        ("asset-types", "Asset types"), ("forms", "Forms"), ("workflows", "Workflows"),
        ("standards", "Standards"), ("defaults", "Defaults"), ("terminology", "Terminology"),
        ("documents", "Documents"), ("taxonomies", "Taxonomies"), ("reports", "Reports"),
        ("data-exchanges", "Data exchanges"), ("standing-rules", "Standing rules"),
        ("schedules", "Schedules"), ("views", "Views"),
    ];
    private static readonly string[] WorkshopKeys =
    [
        "workshop.workspace", "workshop.definitions", "workshop.asset-types", "workshop.forms",
        "workshop.workflows", "workshop.standards", "workshop.defaults", "workshop.terminology",
        "workshop.documents", "workshop.taxonomies", "workshop.reports", "workshop.data-exchanges",
        "workshop.standing-rules", "workshop.schedules", "workshop.views",
    ];

    private static string ReadFixture(string name)
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Harborline.App.slnx"))) root = root.Parent;
        return File.ReadAllText(Path.Combine(root!.FullName, "tests/fixtures", name));
    }

    [Theory]
    [InlineData("health")]
    [InlineData("browse")]
    public void Restores_an_explicit_surface_for_a_declared_workshop_item(string surface)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IMediaQueryObserver>(new Media());
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IWorkshopCatalogueClient>(new FormsCatalogueClient());
        Services.AddSingleton<IPackNavigationClient>(new HttpPackNavigationClient(
            new HttpClient(new Handler(WorkshopFixture)) { BaseAddress = new Uri("http://localhost:7308/") }));
        JSInterop.Mode = JSRuntimeMode.Loose;
        var navigation = Services.GetRequiredService<NavigationManager>();
        navigation.NavigateTo($"http://localhost/forms?surface={surface}&selected=inspection%401.0.0&panels=inspector");
        var shell = Render<Shell>();
        shell.WaitForAssertion(() => Assert.Contains($"platform.{surface}.forms", shell.Find("[data-definition-source]").GetAttribute("data-definition-source"), StringComparison.Ordinal));
        Assert.Contains("Inspection", shell.Find("[data-panel-id=inspector]").TextContent, StringComparison.Ordinal);
        Assert.Equal(surface, QueryHelpers.ParseQuery(new Uri(navigation.Uri).Query)["surface"].ToString());
    }

    [Fact]
    public void Addressed_workshop_forms_renders_its_seeded_grid_and_lifts_a_row_into_the_declared_inspector_panel()
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IMediaQueryObserver>(new Media());
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IWorkshopCatalogueClient>(new FormsCatalogueClient());
        Services.AddSingleton<IPackNavigationClient>(new HttpPackNavigationClient(
            new HttpClient(new Handler(WorkshopFixture)) { BaseAddress = new Uri("http://localhost:7308/") }));
        JSInterop.Mode = JSRuntimeMode.Loose;

        var shell = Render<Shell>();

        shell.WaitForAssertion(() => shell.Find("[data-pane='navigation'] a[href='/forms']").Click());
        Assert.Empty(shell.FindAll("[data-switcher]"));
        shell.WaitForAssertion(() =>
        {
            Assert.Equal("Forms", shell.Find("main h1").TextContent.Trim());
            Assert.Equal(["Key", "Title", "Version", "Cascade layer"], shell.FindAll("[role=columnheader]").Select(cell => cell.TextContent.Trim()));
            Assert.DoesNotContain("Browse and manage the physical assets", shell.Markup, StringComparison.Ordinal);
        });

        shell.Find("[data-row-id='inspection@1.0.0']").DoubleClick();
        shell.WaitForAssertion(() =>
        {
            var inspector = shell.Find("[data-pane='end-panel'] [data-panel-id='inspector']");
            Assert.Contains("Inspection", inspector.TextContent, StringComparison.Ordinal);
            Assert.Contains("Pack", inspector.TextContent, StringComparison.Ordinal);
            Assert.Empty(shell.FindAll("main [aria-label='Definition inspector']"));
            Assert.EndsWith("/forms?selected=inspection%401.0.0&panels=inspector", Services.GetRequiredService<NavigationManager>().Uri, StringComparison.Ordinal);
        });
    }

    [Theory]
    [InlineData("", "inspection@1.0.0")]
    [InlineData(" \t\r\n ", "inspection@1.0.0")]
    [InlineData("Inspection", "Inspection")]
    [InlineData("  Inspection  ", "Inspection")]
    public void Inspector_shows_a_stable_identity_on_activation_and_restore(string title, string expectedIdentity)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IMediaQueryObserver>(new Media());
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IWorkshopCatalogueClient>(new FormsCatalogueClient(title));
        Services.AddSingleton<IPackNavigationClient>(new HttpPackNavigationClient(
            new HttpClient(new Handler(WorkshopFixture)) { BaseAddress = new Uri("http://localhost:7308/") }));
        JSInterop.Mode = JSRuntimeMode.Loose;
        var navigation = Services.GetRequiredService<NavigationManager>();
        navigation.NavigateTo("http://localhost/forms?source=shared%20link#details");
        var shell = Render<Shell>();
        shell.WaitForAssertion(() => Assert.NotEmpty(shell.FindAll("[data-row-id='inspection@1.0.0']")));
        shell.Find("[data-row-id='inspection@1.0.0']").DoubleClick();

        void AssertIdentity(IRenderedComponent<Shell> rendered)
        {
            var inspector = rendered.Find("[data-panel-id='inspector']");
            Assert.Equal(expectedIdentity, inspector.QuerySelector("[aria-label='Definition inspector'] h3")!.TextContent);
            Assert.Contains($"{expectedIdentity} · follows selection", inspector.QuerySelectorAll("p").Select(paragraph => paragraph.TextContent));
            var address = QueryHelpers.ParseQuery(new Uri(navigation.Uri).Query);
            Assert.Equal("inspection@1.0.0", address["selected"].ToString());
            Assert.Equal("inspector", address["panels"].ToString());
            Assert.Equal("shared link", address["source"].ToString());
            Assert.Equal("#details", new Uri(navigation.Uri).Fragment);
        }

        shell.WaitForAssertion(() => AssertIdentity(shell));
        var copiedAddress = navigation.Uri;
        shell.Dispose();
        var restored = Render<Shell>();
        restored.WaitForAssertion(() => AssertIdentity(restored));
        Assert.Equal(copiedAddress, navigation.Uri);
    }

    // As in apps/react: the End panel docks once the window less the labelled rail (236px) leaves 944px for Main and the panel; narrower, it overlays Main.
    [Theory]
    [InlineData(480, "true")]
    [InlineData(720, "true")]
    [InlineData(1024, "true")]
    [InlineData(1280, null)]
    public void Shared_workshop_address_restores_the_same_frame_and_command_census(double width, string? overlay)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IMediaQueryObserver>(new Media());
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IWorkshopCatalogueClient>(new FormsCatalogueClient());
        Services.AddSingleton<IPackNavigationClient>(new HttpPackNavigationClient(
            new HttpClient(new Handler(WorkshopFixture)) { BaseAddress = new Uri("http://localhost:7308/") }));
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(width);
        var navigation = Services.GetRequiredService<NavigationManager>();
        navigation.NavigateTo("http://localhost/forms?selected=inspection%401.0.0&panels=inspector,pilot");

        var shell = Render<Shell>();

        shell.WaitForAssertion(() =>
        {
            Assert.Equal("Forms", shell.Find("main h1").TextContent.Trim());
            Assert.Contains("Inspection", shell.Find("[data-panel-id='inspector']").TextContent, StringComparison.Ordinal);
        });
        var declaration = JsonSerializer.Deserialize<PackNavigationResponse>(WorkshopFixture, new JsonSerializerOptions(JsonSerializerDefaults.Web))!.Pack!;
        var workspace = Assert.Single(declaration.SeedWorkspaces);
        var group = Assert.Single(workspace.Groups!);
        var panel = Assert.Single(declaration.PanelSet!);
        Assert.Equal(("workshop", "workshop.workspace"), (workspace.Id, workspace.LabelKey));
        Assert.Equal(("definitions", "workshop.definitions"), (group.Id, group.LabelKey));
        Assert.Equal(WorkshopItems.Select(item => item.Id), group.ItemIds);
        Assert.Equal(WorkshopItems.Select(item => (item.Id, $"workshop.{item.Id}", item.Label)),
            group.Items!.Select(item => (item.Id, item.LabelKey, item.Label)));
        const string inspectorLabel = "Inspector";
        var rail = shell.Find("[data-pane='navigation']");
        // A phone (640px or narrower) has the bottom tab bar, whose tenant is the Banner's; no Bottom panel switch; and a push sheet
        // with a Back row in place of the tab strip, so the open panel is named by its region.
        var phone = width <= 640;
        Assert.Equal("Meridian Campus Group", (phone ? shell.Find("[data-pane='banner'] .happ-crumbs__tenant") : rail.QuerySelector(".happ-rail__tenant")!).TextContent);
        Assert.Empty(shell.FindAll("[data-switcher]"));
        // Home, then every declared item as one flat list; group and workspace names are not rail rows.
        Assert.Equal([("/", "Home"), .. WorkshopItems.Select(item => ($"/{item.Id}", item.Label)), ("/tasks", "Tasks")],
            rail.QuerySelectorAll("a").Select(link => (link.GetAttribute("href")!, link.TextContent)));
        Assert.DoesNotContain("Definitions", rail.TextContent, StringComparison.Ordinal);
        Assert.All(WorkshopKeys, key => Assert.DoesNotContain(key, rail.TextContent, StringComparison.Ordinal));
        Assert.Equal("page", shell.Find("a[href='/forms']").GetAttribute("aria-current"));
        Assert.Equal("Forms", shell.Find("[data-pane='banner'] nav[aria-label='You are here'] [aria-current='page']").TextContent.Trim());
        // The Banner's pane switches (nav.bar bound to banner.panes); the End panel one is on with the restored Inspector.
        Assert.Equal(phone ? [("End sidebar", "false"), ("End panel", "true")] : [("End sidebar", "false"), ("Bottom panel", "false"), ("End panel", "true")],
            shell.FindAll("[data-pane='banner'] button[aria-pressed]").Select(toggle => (toggle.GetAttribute("aria-label")!, toggle.GetAttribute("aria-pressed")!)));
        Assert.Equal(("inspector", "panels.inspector.toggle"), (panel.Id, panel.Binding));
        Assert.Null(declaration.ModeSwitch);
        var inspector = shell.Find("[data-panel-id='inspector']");
        // The End panel's tab strip names the panel; its body sits directly in the panel.
        Assert.Equal(new[] { "P", "SECTION" }, inspector.Children.Select(child => child.TagName));
        Assert.Equal("Inspection · follows selection", inspector.Children[0].TextContent);
        Assert.Equal("Definition inspector", inspector.Children[1].GetAttribute("aria-label"));
        Assert.Null(inspector.QuerySelector(".happ-pilot"));
        var address = QueryHelpers.ParseQuery(new Uri(navigation.Uri).Query);
        // One implicit facet and one open record: the selected definition in this bounded fixture.
        Assert.Equal(((string?)null, "inspection@1.0.0", "default", "inspector", overlay),
            (address.TryGetValue("mode", out var mode) ? mode.ToString() : null,
             address["selected"].ToString(), inspector.QuerySelector("[role='tablist']") is null ? "default" : null,
             Assert.Single(shell.FindAll("[data-pane='end-panel'] [data-panel-id]")).GetAttribute("data-panel-id"),
             shell.Find("[data-pane='end-panel']").GetAttribute("data-overlay")));
        Assert.Equal(inspectorLabel, phone ? inspector.GetAttribute("aria-label") : shell.Find("[data-pane='end-panel'] [role='tab'][aria-selected='true']").TextContent);
        Assert.Equal(new[] { "inspection@1.0.0" }, inspector.QuerySelectorAll("[aria-label='Definition inspector'] h3").Select(heading => heading.TextContent == "Inspection" ? "inspection@1.0.0" : null));
        Assert.Equal("inspector", address["panels"].ToString());
        // The address asked for an undeclared Pilot panel: it is dropped, and nothing offers it.
        Assert.Empty(shell.FindAll("[data-panel-id='pilot']"));
        Assert.DoesNotContain(shell.FindAll("button"), button => button.TextContent.Trim() == "Pilot");
        var toggle = shell.Find("[data-pane='banner'] button[aria-label='End panel']");
        Assert.Equal("true", toggle.GetAttribute("aria-pressed"));
        shell.Find(phone ? "button[aria-label='Back to Forms']" : $"[data-pane='end-panel'] .hl-tabs__closes button[aria-label='Close {inspectorLabel}']").Click();
        Assert.Empty(shell.FindAll("[data-panel-id]"));
        Assert.Empty(shell.FindAll("[data-pane='end-panel']"));
        Assert.Equal("false", shell.Find("[data-pane='banner'] button[aria-label='End panel']").GetAttribute("aria-pressed"));
        Assert.False(QueryHelpers.ParseQuery(new Uri(navigation.Uri).Query).ContainsKey("panels"));
        shell.Find("[data-pane='banner'] button[aria-label='End panel']").Click();
        Assert.Equal("true", shell.Find("[data-pane='banner'] button[aria-label='End panel']").GetAttribute("aria-pressed"));
        Assert.Contains("Inspection", shell.Find("[data-panel-id='inspector']").TextContent, StringComparison.Ordinal);
        Assert.Equal("inspector", QueryHelpers.ParseQuery(new Uri(navigation.Uri).Query)["panels"].ToString());
        shell.Find("[data-pane='banner'] button[aria-label='End panel']").Click();
        Assert.Empty(shell.FindAll("[data-panel-id]"));
        Assert.False(QueryHelpers.ParseQuery(new Uri(navigation.Uri).Query).ContainsKey("panels"));
    }

    [Theory]
    [InlineData("http://localhost/forms")]
    [InlineData("http://localhost/forms?selected=inspection%401.0.0&panels=inspector")]
    [InlineData("http://localhost/forms?source=shared%20link&selected=inspection%401.0.0&panels=inspector#details")]
    public void Canonical_workshop_address_with_Access_first_restores_owner_after_delayed_configuration_and_reload_without_replacing_navigation(string address)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IMediaQueryObserver>(new Media());
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IWorkshopCatalogueClient>(new FormsCatalogueClient());
        var navigationReady = new TaskCompletionSource();
        Services.AddSingleton<IPackNavigationClient>(new HttpPackNavigationClient(
            new HttpClient(new Handler(AccessFirstFixture) { Ready = navigationReady.Task }) { BaseAddress = new Uri("http://localhost:7308/") }));
        JSInterop.Mode = JSRuntimeMode.Loose;
        var navigation = Assert.IsType<BunitNavigationManager>(Services.GetRequiredService<NavigationManager>());
        navigation.NavigateTo(address);
        var initialHistory = navigation.History.ToArray();

        var shell = Render<Shell>();
        Assert.Empty(shell.FindAll("a[href='/forms']"));
        Assert.Empty(shell.FindAll("[data-switcher]"));
        navigationReady.SetResult();

        shell.WaitForAssertion(() =>
        {
            Assert.Equal("Forms", shell.Find("main h1").TextContent.Trim());
            Assert.Equal("page", shell.Find("a[href='/forms']").GetAttribute("aria-current"));
            Assert.Equal("Forms", shell.Find("[data-pane='banner'] nav[aria-label='You are here'] [aria-current='page']").TextContent.Trim());
            Assert.NotEmpty(shell.FindAll("[role=grid]"));
            if (address.Contains("panels=inspector", StringComparison.Ordinal))
                Assert.Contains("Inspection", shell.Find("[data-panel-id='inspector']").TextContent, StringComparison.Ordinal);
            Assert.Equal(address, navigation.Uri);
            Assert.Equal(initialHistory, navigation.History);
        });
        // Both declared workspaces' items are offered in one flat list, in declaration order.
        shell.WaitForAssertion(() => Assert.Equal(["/", "/access.holders", .. WorkshopItems.Select(item => $"/{item.Id}"), "/tasks"],
            shell.FindAll("[data-pane='navigation'] a").Select(link => link.GetAttribute("href"))));
        shell.Dispose();
        var restored = Render<Shell>();
        restored.WaitForAssertion(() =>
        {
            Assert.Equal("page", restored.Find("a[href='/forms']").GetAttribute("aria-current"));
            Assert.Equal("Forms", restored.Find("[data-pane='banner'] nav[aria-label='You are here']").TextContent.Trim());
            if (address.Contains("panels=inspector", StringComparison.Ordinal))
                Assert.Contains("Inspection", restored.Find("[data-panel-id='inspector']").TextContent, StringComparison.Ordinal);
            Assert.Equal(address, navigation.Uri);
            Assert.Equal(initialHistory, navigation.History);
        });
        restored.Find("a[href='/access.holders']").Click();
        Assert.Equal("Holders", restored.Find("[data-pane='banner'] nav[aria-label='You are here']").TextContent.Trim());
        Assert.False(QueryHelpers.ParseQuery(new Uri(navigation.Uri).Query).ContainsKey("selected"));
        restored.Find("a[href='/forms']").Click();
        Assert.Equal("page", restored.Find("a[href='/forms']").GetAttribute("aria-current"));
        Assert.Equal("Forms", restored.Find("[data-pane='banner'] nav[aria-label='You are here']").TextContent.Trim());
        // Navigation pushes a new page's address: the query's own state (source) carries over; a fragment belongs to the page it was on.
        Assert.Equal(string.Empty, new Uri(navigation.Uri).Fragment);
        Assert.Equal(QueryHelpers.ParseQuery(new Uri(address).Query).GetValueOrDefault("source"), QueryHelpers.ParseQuery(new Uri(navigation.Uri).Query).GetValueOrDefault("source"));
    }

    [Theory]
    [InlineData("missing")]
    [InlineData("assets")]
    [InlineData("unavailable")]
    [InlineData("forms")]
    [InlineData("empty")]
    public void Address_without_a_workshop_item_clears_stale_selection_and_undeclared_panels(string item)
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IMediaQueryObserver>(new Media());
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        var declaration = JsonSerializer.Deserialize<PackNavigationResponse>(AccessFirstFixture, options)!;
        if (item == "forms") declaration = declaration with { Pack = declaration.Pack! with { SeedWorkspaces = declaration.Pack!.SeedWorkspaces.Where(workspace => workspace.Id != "workshop").ToArray() } };
        if (item == "empty") declaration = declaration with { Pack = declaration.Pack! with { SeedWorkspaces = [], PanelSet = [] } };
        Services.AddSingleton<IPackNavigationClient>(new HttpPackNavigationClient(
            new HttpClient(new Handler(JsonSerializer.Serialize(declaration, options))) { BaseAddress = new Uri("http://localhost:7308/") }));
        JSInterop.Mode = JSRuntimeMode.Loose;
        var navigation = Assert.IsType<BunitNavigationManager>(Services.GetRequiredService<NavigationManager>());
        navigation.NavigateTo($"http://localhost/{item}?selected=inspection%401.0.0&panels=pilot");
        var shell = Render<Shell>();
        shell.WaitForAssertion(() =>
        {
            var page = item == "assets" ? "Assets" : "Not found";
            Assert.Equal(page, shell.Find("main h1").TextContent.Trim());
            Assert.Equal(page, shell.Find("[data-pane='banner'] nav[aria-label='You are here']").TextContent.Trim());
            if (item == "empty") Assert.Equal(["/"], shell.FindAll("[data-pane='navigation'] a").Select(link => link.GetAttribute("href")));
            var address = QueryHelpers.ParseQuery(new Uri(navigation.Uri).Query);
            Assert.Equal($"/{item}", new Uri(navigation.Uri).AbsolutePath);
            Assert.False(address.ContainsKey("selected"));
            Assert.False(address.ContainsKey("panels"));
            var replacement = Assert.Single(navigation.History);
            Assert.Equal($"http://localhost/{item}", replacement.Uri);
            Assert.True(replacement.Options.ReplaceHistoryEntry);
        });
    }

    [Fact]
    public void The_root_address_opens_Home()
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IMediaQueryObserver>(new Media());
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new HttpPackNavigationClient(
            new HttpClient(new Handler(WorkshopFixture)) { BaseAddress = new Uri("http://localhost:7308/") }));
        JSInterop.Mode = JSRuntimeMode.Loose;

        var shell = Render<Shell>();

        shell.WaitForAssertion(() =>
        {
            // "/" is Home (identity-based paths): the Assets body lives at /assets now.
            Assert.Equal("Home", shell.Find("main h1").TextContent.Trim());
            Assert.Equal("page", shell.Find("[data-pane='navigation'] a[href='/']").GetAttribute("aria-current"));
            Assert.Equal("http://localhost/", Services.GetRequiredService<NavigationManager>().Uri);
        });
    }

    [Fact]
    public void Seeded_workshop_workspace_has_a_user_facing_label()
    {
        var fixture = WorkshopFixture;
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IMediaQueryObserver>(new Media());
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IWorkshopCatalogueClient>(new FormsCatalogueClient());
        Services.AddSingleton<IPackNavigationClient>(new HttpPackNavigationClient(
            new HttpClient(new Handler(fixture)) { BaseAddress = new Uri("http://localhost:7308/") }));
        JSInterop.Mode = JSRuntimeMode.Loose;

        var shell = Render<Shell>();

        // The only workspace has no switcher, so its label shows where the person is: in the breadcrumb.
        shell.WaitForAssertion(() => shell.Find("[data-pane='navigation'] a[href='/forms']").Click());
        Assert.Equal("Forms", shell.Find("[data-pane='banner'] nav[aria-label='You are here'] [aria-current='page']").TextContent.Trim());
    }

    [Fact]
    public void Shared_declaration_renders_Access_and_panels_removal_removes_them_and_a_refused_read_retries()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Harborline.App.slnx"))) root = root.Parent;
        var fixture = File.ReadAllText(Path.Combine(root!.FullName, "tests/fixtures/access-navigation.json"));
        var response = JsonSerializer.Deserialize<PackNavigationResponse>(fixture, new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
        var handler = new Handler(fixture);
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IMediaQueryObserver>(new Media());
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new HttpPackNavigationClient(new HttpClient(handler) { BaseAddress = new Uri("http://localhost:7308/") }));
        JSInterop.Mode = JSRuntimeMode.Loose;
        var first = Render<Shell>();
        first.WaitForAssertion(() => Assert.Contains("Holders", first.Markup, StringComparison.Ordinal));
        Assert.Equal("/api/local-node/navigation/workspaces", handler.LastPath);
        // One workspace (Access, holding Holders) and one panel (Access details) reach the panes.
        Assert.Empty(first.FindAll("[data-switcher]"));
        Assert.Equal(["/", "/access.holders", "/tasks"], first.FindAll("[data-pane='navigation'] a").Select(link => link.GetAttribute("href")));
        first.Find("[data-pane='banner'] button[aria-label='End panel']").Click();
        Assert.NotNull(first.Find("[data-pane='end-panel'] [data-panel-id='access-details']"));
        first.Dispose();

        handler.Json = JsonSerializer.Serialize(response with { Pack = response.Pack! with { SeedWorkspaces = [], PanelSet = [] } });
        var removed = Render<Shell>();
        removed.WaitForAssertion(() => Assert.Equal(["/"], removed.FindAll("[data-pane='navigation'] a").Select(link => link.GetAttribute("href"))));
        Assert.DoesNotContain("Holders", removed.Markup, StringComparison.Ordinal);
        // With no declared panel, the End panel opens on its empty zone.
        removed.Find("[data-pane='banner'] button[aria-label='End panel']").Click();
        Assert.Contains("Nothing here yet", removed.Find("[data-pane='end-panel']").TextContent, StringComparison.Ordinal);
        Assert.Empty(removed.FindAll("[data-panel-id]"));
        removed.Dispose();

        handler.Status = HttpStatusCode.Forbidden;
        var refused = Render<Shell>();
        refused.WaitForAssertion(() => Assert.Contains("Unable to load application navigation", refused.Find("[role='alert']").TextContent, StringComparison.Ordinal));
        handler.Status = HttpStatusCode.OK;
        handler.Json = fixture;
        refused.Find("[role='alert'] button").Click();
        refused.WaitForAssertion(() => Assert.Contains("Holders", refused.Markup, StringComparison.Ordinal));
        Assert.Empty(refused.FindAll("[role='alert']"));
    }

    // P7: activating a definition opens the Inspector as the current tab, even while another open panel is the current one. The second
    // panel is the built-in Pilot declaration, added to the Workshop fixture.
    [Fact]
    public void Activating_a_definition_makes_the_Inspector_the_current_tab()
    {
        var declaration = System.Text.Json.Nodes.JsonNode.Parse(WorkshopFixture)!;
        declaration["pack"]!["panelSet"]!.AsArray().Add(System.Text.Json.Nodes.JsonNode.Parse("""{"id":"pilot","labelKey":"Pilot","binding":"panels.pilot.toggle","shortcut":"mod+shift+p","defaultWidth":400,"minimumHeight":300,"defaultOpen":false}"""));
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IMediaQueryObserver>(new Media());
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IWorkshopCatalogueClient>(new FormsCatalogueClient());
        Services.AddSingleton<IPackNavigationClient>(new HttpPackNavigationClient(
            new HttpClient(new Handler(declaration.ToJsonString())) { BaseAddress = new Uri("http://localhost:7308/") }));
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1400);
        Services.GetRequiredService<NavigationManager>().NavigateTo("http://localhost/forms?panels=inspector,pilot");
        var shell = Render<Shell>();
        string Current() => shell.Find("[data-pane='end-panel'] [role='tab'][aria-selected='true']").TextContent;
        shell.WaitForAssertion(() => Assert.Equal("Pilot", Current()));
        shell.WaitForAssertion(() => shell.Find("[data-row-id='inspection@1.0.0']").DoubleClick());
        shell.WaitForAssertion(() => Assert.Contains("Inspection", shell.Find("[data-panel-id='inspector']").TextContent, StringComparison.Ordinal));
        Assert.Equal("Inspector", Current());
    }

    private sealed class Handler(string json) : HttpMessageHandler
    {
        public string Json = json;
        public HttpStatusCode Status = HttpStatusCode.OK;
        public string? LastPath;
        public Task Ready = Task.CompletedTask;
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            LastPath = request.RequestUri!.AbsolutePath;
            await Ready.WaitAsync(cancellationToken);
            return new HttpResponseMessage(Status) { Content = new StringContent(Json, Encoding.UTF8, "application/json") };
        }
    }
    private sealed class Media(int width = 1600) : IMediaQueryObserver
    {
        public ValueTask<IMediaQuerySubscription> ObserveAsync(string query, Func<MediaQueryChange, ValueTask> changed, CancellationToken cancellationToken = default) => new(new Subscription(query, width));
        private sealed class Subscription(string query, int width) : IMediaQuerySubscription
        {
            public string Query => query;
            public bool Matches => System.Text.RegularExpressions.Regex.Matches(query, @"(min|max)-width:\s*(\d+)px")
                .All(match => match.Groups[1].Value == "min" ? width >= int.Parse(match.Groups[2].Value, System.Globalization.CultureInfo.InvariantCulture)
                    : width <= int.Parse(match.Groups[2].Value, System.Globalization.CultureInfo.InvariantCulture));
            public ValueTask DisposeAsync() => ValueTask.CompletedTask;
        }
    }

    private sealed class FormsCatalogueClient(string title = "Inspection") : IWorkshopCatalogueClient
    {
        private static readonly ViewRenderPlan Plan = new(
            "sha256:test", "platform.list.forms", "1.0.0", "harborline.platform", "1.0.0", "ViewDefinition",
            new ViewRenderPlanBindings("layout.table", new ViewRenderPlanParameters([
                new("formId", "Key"), new("title", "Title"), new("version", "Version"), new("cascadeLayer", "Cascade layer")] )));
        private static readonly JsonElement Body = JsonElement.Parse("""{"cascadeLayer":"Pack","privateNote":"Private body is not an identity"}""");
        private readonly WorkshopCatalogueEntry Entry = new("inspection", "1.0.0", "Active", new WorkshopLocalizedText("en", new Dictionary<string, string> { ["en"] = title }), Body, null);

        public Task<WorkshopCatalogueEntry> ReadViewAsync(string viewId, CancellationToken cancellationToken = default) =>
            Task.FromResult(Entry with { Id = viewId, RenderPlan = Plan with { DefinitionId = viewId } });
        public Task<WorkshopCatalogueList> ListAsync(string kind, CancellationToken cancellationToken = default) =>
            Task.FromResult(new WorkshopCatalogueList([Entry], []));
        public Task<WorkshopCatalogueEntry> ReadFormAsync(string id, string? version = null, CancellationToken cancellationToken = default) => throw new NotSupportedException();
        public Task<JsonElement> ReadJsonAsync(string path, CancellationToken cancellationToken = default) => throw new NotSupportedException();
        public Task<JsonElement> PostJsonAsync(string path, object body, CancellationToken cancellationToken = default) => throw new NotSupportedException();
        public Task<JsonElement> PostArtifactAsync(string path, byte[] artifact, CancellationToken cancellationToken = default) => throw new NotSupportedException();
        public Task<byte[]> ExportAsync(JsonElement candidate, CancellationToken cancellationToken = default) => throw new NotSupportedException();
    }
}
