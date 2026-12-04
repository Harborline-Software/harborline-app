using AngleSharp.Dom;
using Bunit;
using Bunit.TestDoubles;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Microsoft.AspNetCore.Components;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

/// <summary>
/// Identity-based paths, the Banner's banner.title trail and the list page's list.head and place crumb, after the DES-0008
/// prototype (crumbs(), list.head, list.crumb; design.md §11). Expected values are literals from tests/fixtures/blocks/pages/todo.list.json (what the API mock node serves).
/// Mirrors apps/react/src/__tests__/routes.test.tsx.
/// </summary>
public sealed class RouteTests : BunitContext
{
    public static TheoryData<string, ShellRoute> Routes => new()
    {
        { "/", new ShellRoute.Home() },
        { "/tasks", new ShellRoute.List("tasks") },
        { "/tasks/task-3", new ShellRoute.Record("tasks", "task-3") },
        { "/tasks/place/loc/North%20Campus/North%20Hall", new ShellRoute.Place("tasks", "loc", ["North Campus", "North Hall"]) },
        { "/access.holders", new ShellRoute.List("access.holders") },
    };

    [Theory]
    [MemberData(nameof(Routes))]
    public void A_path_reads_as_a_page_and_writes_back(string path, ShellRoute route)
    {
        Assert.Equal(route, ShellRoute.Parse(path));
        Assert.Equal(path, route.Path);
    }

    [Theory]
    [InlineData("/tasks/place")]
    [InlineData("/tasks/place/loc")]
    [InlineData("/tasks/a/b")]
    [InlineData("/tasks/place/floor/North%20Hall")]
    public void A_path_that_names_no_page_reads_as_not_found(string path) => Assert.Equal(new ShellRoute.NotFound(), ShellRoute.Parse(path));

    [Fact]
    public void The_rail_carries_the_real_paths()
    {
        var shell = Open("/");
        Assert.Equal([("Home", "/"), ("Assets", "/assets"), ("Run report", "/run-report"), ("Tasks", "/tasks")],
            shell.FindAll("[data-pane='navigation'] a").Select(link => (link.TextContent, link.GetAttribute("href")!)));
        Assert.Empty(shell.FindAll("[data-pane='navigation'] a[data-enhance-nav]"));
    }

    [Fact]
    public void Home_a_list_a_record_and_a_place_draw_from_a_pasted_address()
    {
        var home = Open("/");
        Assert.Equal([("Home", null, "page")], Trail(home));

        var list = Open("/tasks");
        list.WaitForAssertion(() => Assert.Equal("Tasks", Heading(list)));
        Assert.Equal([("Tasks", null, "page")], Trail(list));
        Assert.Equal("5", list.Find("main .happ-head__n").TextContent);
        Assert.Equal([("List", "true")], list.FindAll("main .happ-head [role='radio']").Select(option => (option.TextContent.Trim(), option.GetAttribute("aria-checked")!)));
        Assert.Empty(Crumb(list));

        var record = Open("/tasks/task-3");
        record.WaitForAssertion(() => Assert.Equal("Replace filter", Heading(record)));
        Assert.Equal([("Tasks", "/tasks", null), ("Replace filter", null, "page")], Trail(record));
        Assert.Equal(["Status", "In progress", "Location", "North Campus › North Hall", "System", "HVAC"],
            record.FindAll("main [data-block-kind='record.details'] dt, main [data-block-kind='record.details'] dd").Select(cell => cell.TextContent));

        var place = Open("/tasks/place/loc/North%20Campus/North%20Hall");
        place.WaitForAssertion(() => Assert.Equal("North Hall", Heading(place)));
        Assert.Equal([("Tasks", "/tasks", null), ("North Hall", null, "page")], Trail(place));
        Assert.Equal("Location", place.Find("main nav.happ-crumb").GetAttribute("aria-label"));
        Assert.Equal([("Tasks", "/tasks"), ("North Campus", "/tasks/place/loc/North%20Campus")], Crumb(place));
        Assert.DoesNotContain("North Hall", place.Find("main .happ-crumb").TextContent, StringComparison.Ordinal);
        Assert.Equal("Building · 2 tasks · North Campus", place.Find("main .happ-head__sub").TextContent);
        Assert.Empty(place.FindAll("main .happ-head__n"));
        Assert.Equal([("Inspect air handler", "/tasks/task-1"), ("Replace filter", "/tasks/task-3")], Links(place, "rows"));
    }

    [Fact]
    public void A_top_place_has_its_summary_and_the_sys_tree_a_System_crumb()
    {
        var campus = Open("/tasks/place/loc/North%20Campus");
        campus.WaitForAssertion(() => Assert.Equal("North Campus", Heading(campus)));
        Assert.Equal("Campus · 4 tasks", campus.Find("main .happ-head__sub").TextContent);
        Assert.Equal([("Tasks", "/tasks")], Crumb(campus));
        Assert.Equal([("North Hall | 2", "/tasks/place/loc/North%20Campus/North%20Hall"), ("Library | 2", "/tasks/place/loc/North%20Campus/Library")], Links(campus, "places"));

        var system = Open("/tasks/place/sys/HVAC");
        system.WaitForAssertion(() => Assert.Equal("HVAC", Heading(system)));
        Assert.Equal("System", system.Find("main nav.happ-crumb").GetAttribute("aria-label"));
        Assert.Equal("System · 2 tasks", system.Find("main .happ-head__sub").TextContent);
    }

    [Fact]
    public void List_rows_link_to_place_and_record_routes_each_navigation_pushes_and_Back_returns()
    {
        var shell = Open("/tasks");
        var navigation = Services.GetRequiredService<BunitNavigationManager>();
        shell.WaitForAssertion(() => Assert.Equal("Tasks", Heading(shell)));
        Assert.Equal([("North Campus | 4", "/tasks/place/loc/North%20Campus"), ("South Campus | 1", "/tasks/place/loc/South%20Campus")], Links(shell, "places"));
        Assert.Equal(["/tasks/place/sys/HVAC", "/tasks/place/sys/Electrical", "/tasks/place/sys/Heating"], Links(shell, "systems").Select(link => link.Href));
        var pushed = navigation.History.Count;
        shell.Find("[data-block-id='places'] a").Click();
        Assert.Equal("/tasks/place/loc/North%20Campus", new Uri(navigation.Uri).AbsolutePath);
        Assert.Equal("North Campus", Heading(shell));
        shell.Find("[data-block-id='rows'] a").Click();
        Assert.Equal("/tasks/task-1", new Uri(navigation.Uri).AbsolutePath);
        Assert.Equal("Inspect air handler", Heading(shell));
        // Both navigations pushed an entry; in-page address changes replace the current one.
        Assert.Equal(pushed + 2, navigation.History.Count);

        // Back: the browser reports the previous address; the Shell reads the page back from it.
        navigation.NavigateTo("http://localhost/tasks/place/loc/North%20Campus");
        shell.WaitForAssertion(() => Assert.Equal("North Campus", Heading(shell)));
        shell.Find("main .happ-crumb a").Click();
        Assert.Equal("/tasks", new Uri(navigation.Uri).AbsolutePath);
        Assert.Equal("Tasks", Heading(shell));
    }

    [Theory]
    [InlineData("/nowhere")]
    [InlineData("/tasks/task-99")]
    [InlineData("/tasks/place/loc/Atlantis")]
    public void An_unknown_path_draws_a_not_found_refusal_as_a_block(string path)
    {
        var shell = Open(path);
        shell.WaitForAssertion(() => Assert.Equal($"route.not_found: Nothing is at {path}", shell.Find("main [data-block-kind='page.header'] [role='note']").TextContent));
        Assert.Equal("Not found", Heading(shell));
    }

    [Fact]
    public void The_trail_leads_with_the_page_icon_while_the_rail_shows_labels_and_with_the_tenant_while_it_is_compact()
    {
        var shell = Open("/tasks");
        IElement Lead() => shell.Find("[data-pane='banner'] nav[aria-label='You are here']");
        Assert.Equal("T", Lead().QuerySelector(".happ-crumbs__icon")!.GetAttribute("data-initials"));
        Assert.Null(Lead().QuerySelector(".happ-crumbs__mark"));
        shell.Find("[data-pane='navigation'] button[aria-label='Navigation']").Click();
        Assert.Null(Lead().QuerySelector(".happ-crumbs__icon"));
        Assert.Equal(("MC", "Meridian Campus Group"), (Lead().QuerySelector(".happ-crumbs__mark")!.TextContent, Lead().QuerySelector(".happ-crumbs__tenant")!.TextContent));
        Assert.Equal(["/"], Lead().QuerySelectorAll(".happ-crumbs__sep").Select(sep => sep.TextContent));
    }

    // P3: Back and Forward restore the whole address: the page, even between two refused addresses, and the panels in the query.
    [Fact]
    public void Back_between_two_refused_addresses_names_the_restored_one()
    {
        var shell = Open("/tasks/a/b");
        shell.WaitForAssertion(() => Assert.Equal("route.not_found: Nothing is at /tasks/a/b", Refusal(shell)));
        Open("/nowhere/a/b");
        shell.WaitForAssertion(() => Assert.Equal("route.not_found: Nothing is at /nowhere/a/b", Refusal(shell)));
    }

    [Fact]
    public void Back_or_Forward_that_changes_only_the_query_restores_the_open_panels()
    {
        var shell = Open("/tasks");
        var navigation = Services.GetRequiredService<BunitNavigationManager>();
        shell.WaitForAssertion(() => Assert.Equal("Tasks", Heading(shell)));
        Assert.Empty(shell.FindAll("[data-pane='end-panel']"));
        Open("/tasks?panels=pilot");
        shell.WaitForAssertion(() => Assert.Equal(["Pilot"], shell.FindAll("[data-pane='end-panel'] [role='tab']").Select(tab => tab.TextContent)));
        Assert.Equal("?panels=pilot", new Uri(navigation.Uri).Query);
        Open("/tasks");
        shell.WaitForAssertion(() => Assert.Empty(shell.FindAll("[data-pane='end-panel']")));
        Assert.Equal(string.Empty, new Uri(navigation.Uri).Query);
    }

    private static string? Refusal(IRenderedComponent<Shell> shell) => shell.FindAll("main [data-block-kind='page.header'] [role='note']").FirstOrDefault()?.TextContent;

    private IRenderedComponent<Shell>? shell;

    // The first address renders the Shell; a later one is a pasted address in the same browser, reaching it as a location change.
    private IRenderedComponent<Shell> Open(string path)
    {
        if (shell is not null)
        {
            Services.GetRequiredService<NavigationManager>().NavigateTo($"http://localhost{path}");
            return shell;
        }
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1280);
        Services.GetRequiredService<NavigationManager>().NavigateTo($"http://localhost{path}");
        var rendered = shell = Render<Shell>();
        rendered.WaitForAssertion(() => Assert.NotNull(rendered.Find("[data-pane='banner'] nav[aria-label='You are here']")));
        return rendered;
    }

    private static (string, string?, string?)[] Trail(IRenderedComponent<Shell> shell) =>
        shell.FindAll("[data-pane='banner'] nav[aria-label='You are here'] :is(.hl-breadcrumb__link,.hl-breadcrumb__text)")
            .Select(step => (step.TextContent, step.GetAttribute("href"), step.GetAttribute("aria-current"))).ToArray();
    private static (string, string)[] Crumb(IRenderedComponent<Shell> shell) =>
        shell.FindAll("main .happ-crumb a").Select(link => (link.TextContent, link.GetAttribute("href")!)).ToArray();
    private static (string Text, string Href)[] Links(IRenderedComponent<Shell> shell, string block) =>
        shell.FindAll($"[data-block-id='{block}'] a").Select(link => (link.TextContent, link.GetAttribute("href")!)).ToArray();
    private static string? Heading(IRenderedComponent<Shell> shell) => shell.FindAll("main h1").FirstOrDefault()?.TextContent;
}
