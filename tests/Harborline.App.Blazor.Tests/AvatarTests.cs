using AngleSharp.Dom;
using Bunit;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

/// <summary>
/// One avatar for the person everywhere: the rail's account row, the Banner's account button while the rail is hidden, and the
/// account menu's header. After the DES-0008 prototype's .v7-me (avIn: the photo or the initials) with its .v7-medot presence dot.
/// The photo and presence are the account's, as the API mock node serves it (tests/fixtures/blocks/account.json). Mirrors
/// apps/react/src/__tests__/avatar.test.tsx.
/// </summary>
[Collection(nameof(BlockDataInstall))]
public sealed class AvatarTests : BunitContext
{
    private const string Photo = "/avatars/faces/photo-1611432579699-484f7990b127.webp";

    [Fact]
    public void The_photo_and_presence_come_from_the_account_fixture() =>
        Assert.Equal([("meridian", Photo, "online"), ("lakeside", null, "away")],
            FixtureApi.Data.Account.Organizations.Select(org => (org.Id, org.Photo, org.Presence)));

    [Fact]
    public void The_rail_the_Banner_and_the_account_menu_draw_the_same_avatar_photo_and_presence_dot()
    {
        var shell = RenderShell();
        var rail = Markup(RailAvatar(shell));
        Assert.Equal(Photo, RailAvatar(shell).QuerySelector("img")!.GetAttribute("src"));
        Assert.Equal(string.Empty, RailAvatar(shell).QuerySelector("img")!.GetAttribute("alt"));
        Assert.NotNull(RailAvatar(shell).QuerySelector(".happ-av__dot"));
        Assert.Equal("online", RailAvatar(shell).GetAttribute("data-presence"));
        shell.Find("[data-pane='navigation'] button[aria-label='Navigation']").Click();
        Assert.Equal(rail, Markup(shell.Find("[data-pane='banner'] .happ-me .happ-av")));
        shell.Find("[data-pane='banner'] button[aria-label='Morgan Ortiz, account and rail']").Click();
        Assert.Equal(rail, Markup(shell.Find("[role='menu'][aria-label='Account'] .happ-rail__who .happ-av")));
    }

    [Fact]
    public void A_photo_that_fails_to_load_falls_back_to_the_initials()
    {
        var shell = RenderShell();
        RailAvatar(shell).QuerySelector("img")!.TriggerEvent("onerror", new Microsoft.AspNetCore.Components.Web.ErrorEventArgs());
        Assert.Null(RailAvatar(shell).QuerySelector("img"));
        Assert.Equal("MO", RailAvatar(shell).TextContent);
        Assert.NotNull(RailAvatar(shell).QuerySelector(".happ-av__dot"));
    }

    [Fact]
    public void The_organization_where_the_person_has_no_photo_shows_the_initials_and_the_away_dot()
    {
        using var install = new FixtureApi().Install();
        var shell = RenderShell();
        shell.Find("[data-pane='navigation'] .happ-rail__me").Click();
        shell.FindAll("[role='menuitemradio']").Single(option => option.TextContent == "Lakeside Property Trust").Click();
        Assert.Null(RailAvatar(shell).QuerySelector("img"));
        Assert.Equal("MO", RailAvatar(shell).TextContent);
        Assert.Equal("away", RailAvatar(shell).GetAttribute("data-presence"));
        Assert.NotNull(RailAvatar(shell).QuerySelector(".happ-av__dot"));
    }

    [Fact]
    public void Switching_organization_goes_through_the_API_and_draws_the_organization_it_set()
    {
        var api = new FixtureApi();
        using var install = api.Install();
        var shell = RenderShell();
        Choose(shell, "Lakeside Property Trust");
        shell.WaitForAssertion(() => Assert.Equal("Lakeside Property Trust", shell.Find("[data-pane='navigation'] .happ-rail__tenant").TextContent.Trim()));
        Choose(shell, "Meridian Campus Group");
        shell.WaitForAssertion(() => Assert.Equal("Meridian Campus Group", shell.Find("[data-pane='navigation'] .happ-rail__tenant").TextContent.Trim()));
        Assert.Equal([
            new FixtureApi.Request("PUT", "http://node.test/api/local-node/account/current-organization", """{"organizationId":"lakeside"}"""),
            new FixtureApi.Request("PUT", "http://node.test/api/local-node/account/current-organization", """{"organizationId":"meridian"}"""),
        ], api.Requests.Where(request => request.Method == "PUT").Select(request => request with { Cancellation = default }));
    }

    private static void Choose(IRenderedComponent<Shell> shell, string organization)
    {
        shell.Find("[data-pane='navigation'] .happ-rail__me").Click();
        shell.FindAll("[role='menuitemradio']").Single(option => option.TextContent == organization).Click();
    }

    private IRenderedComponent<Shell> RenderShell()
    {
        Services.AddHarborlineUiAdapters();
        Services.AddSingleton(FixtureApi.Data);
        Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
        Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupViewport(1400);
        var shell = Render<Shell>();
        shell.WaitForAssertion(() => Assert.NotNull(shell.Find("[data-pane='banner'] nav[aria-label='You are here']")));
        return shell;
    }

    // bUnit marks each wired event with a per-instance blazor:on<event> id; the browser's DOM carries none.
    private static string Markup(IElement element) => System.Text.RegularExpressions.Regex.Replace(element.OuterHtml, @" blazor:on\w+=""\d+""", string.Empty);
    private static IElement RailAvatar(IRenderedComponent<Shell> shell) => shell.Find("[data-pane='navigation'] .happ-rail__me .happ-av");
}
