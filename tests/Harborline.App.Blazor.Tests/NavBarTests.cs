using Bunit;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Microsoft.AspNetCore.Components;
using Microsoft.AspNetCore.Components.Web;

namespace Harborline.App.Blazor.Tests;

/// <summary>
/// P4: the End panel's "Open a surface" menu closes on Escape from its trigger and on a click outside it, and never stays open once
/// nothing is left to add. Mirrors apps/react/src/blocks/NavBar.test.tsx.
/// </summary>
public sealed class NavBarTests : BunitContext
{
    [Fact]
    public void Account_focus_styles_target_the_focusable_trigger()
    {
        Assert.Contains(".happ-me .hl-user-menu__trigger:focus-visible", BlockData.NavBarCss, StringComparison.Ordinal);
        Assert.Contains(".happ-rail__me .hl-user-menu__trigger:focus-visible", BlockData.RailCss, StringComparison.Ordinal);
    }

    private static readonly PanelTab Pilot = new("pilot", "Pilot", "spark");
    private static readonly PanelTab Inspector = new("inspector", "Inspector", "info");
    private static PanelTabs Tabs(IReadOnlyList<PanelTab>? tabs = null, IReadOnlyList<PanelTab>? addable = null) =>
        new(tabs ?? [Pilot], "pilot", addable ?? [Inspector], EventCallback<string>.Empty, EventCallback<string>.Empty, EventCallback<string>.Empty, EventCallback.Empty);

    private IRenderedComponent<CascadingValue<PanelTabs>> Strip(PanelTabs tabs)
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        return Render<CascadingValue<PanelTabs>>(p => Parameters(p, tabs));
    }

    // CascadingValue drops a child content a later render leaves out, so every render passes both.
    private static void Parameters(ComponentParameterCollectionBuilder<CascadingValue<PanelTabs>> p, PanelTabs tabs) =>
        p.Add(x => x.Value, tabs).AddChildContent<NavBar>(bar => bar.Add(x => x.Bind, ["query", "panel.tabs"]));

    private static AngleSharp.Dom.IElement Trigger(IRenderedComponent<CascadingValue<PanelTabs>> strip) => strip.Find("button[aria-label='Open a surface']");

    [Fact]
    public void The_End_panel_strip_renders_with_platform_Tabs() =>
        Assert.NotNull(Strip(Tabs()).Find(".hl-tabs [role='tablist'][aria-label='Open tabs']"));

    [Fact]
    public void The_add_control_renders_inside_a_platform_Tooltip() =>
        Assert.NotNull(Strip(Tabs()).Find(".hl-tooltip__trigger button[aria-label='Open a surface']"));

    [Fact]
    public async Task The_open_tooltip_describes_the_add_control()
    {
        var strip = Strip(Tabs());
        await strip.Find(".hl-tooltip__trigger > span").FocusInAsync(new FocusEventArgs());
        strip.WaitForAssertion(() => Assert.NotEmpty(strip.FindAll("[role=tooltip]")), TimeSpan.FromSeconds(2));
        var tooltip = strip.Find("[role=tooltip]");
        Assert.Equal("Open a surface", tooltip.TextContent);
        Assert.Equal(tooltip.Id, Trigger(strip).GetAttribute("aria-describedby"));
    }

    [Fact]
    public void The_tab_and_panel_emit_the_shared_accessibility_contract()
    {
        var strip = Strip(Tabs() with { Content = builder => builder.AddContent(0, "Panel body") });
        var tab = strip.Find("[role='tab']");
        var panel = strip.Find("[role='tabpanel']");
        Assert.Equal("Pilot", tab.TextContent);
        Assert.Equal("true", tab.GetAttribute("aria-selected"));
        Assert.Equal("Panel body", panel.TextContent);
        Assert.Equal(panel.Id, tab.GetAttribute("aria-controls"));
        Assert.Equal(tab.Id, panel.GetAttribute("aria-labelledby"));
    }

    [Fact]
    public void Escape_on_the_trigger_closes_the_add_menu()
    {
        var strip = Strip(Tabs());
        Trigger(strip).Click();
        Assert.NotNull(strip.Find("[role=menu][aria-label='Open a surface']"));
        Trigger(strip).KeyDown(new KeyboardEventArgs { Key = "Escape" });
        Assert.Empty(strip.FindAll("[role=menu]"));
        Assert.Equal("false", Trigger(strip).GetAttribute("aria-expanded"));
    }

    [Fact]
    public void Escape_from_the_add_menu_returns_focus_to_its_trigger()
    {
        var module = JSInterop.SetupModule("./block-focus.js");
        var strip = Strip(Tabs());
        Trigger(strip).Click();
        strip.Find("[role=menu]").KeyDown(new KeyboardEventArgs { Key = "Escape" });
        var focus = Assert.Single(module.Invocations, call => call.Identifier == "focusWithin");
        Assert.Equal("[data-panel-add]", focus.Arguments[0]);
    }

    [Fact]
    public async Task Escape_tolerates_a_disconnected_focus_bridge()
    {
        var module = JSInterop.SetupModule("./block-focus.js");
        module.SetupVoid("focusWithin", _ => true).SetException(new Microsoft.JSInterop.JSDisconnectedException("disconnected"));
        var strip = Strip(Tabs());
        Trigger(strip).Click();
        await strip.Find("[role=menu]").KeyDownAsync(new KeyboardEventArgs { Key = "Escape" });
        Assert.Empty(strip.FindAll("[role=menu]"));
    }

    [Fact]
    public void A_click_outside_closes_the_add_menu()
    {
        var strip = Strip(Tabs());
        Trigger(strip).Click();
        strip.Find(".happ-scrim").Click();
        Assert.Empty(strip.FindAll("[role=menu]"));
    }

    [Fact]
    public void The_add_menu_closes_once_nothing_is_left_to_add_and_stays_closed_when_something_returns()
    {
        var strip = Strip(Tabs());
        Trigger(strip).Click();
        strip.Render(p => Parameters(p, Tabs([Pilot, Inspector], [])));
        Assert.Empty(strip.FindAll("[role=menu]"));
        Assert.Equal("false", Trigger(strip).GetAttribute("aria-expanded"));
        strip.Render(p => Parameters(p, Tabs()));
        Assert.Empty(strip.FindAll("[role=menu]"));
    }

    // S3: a nav.bar binding drawn without its source names the binding and the missing source, the same note in both hosts.
    [Theory]
    [InlineData("banner.lead", "banner.lead has no rail source")]
    [InlineData("banner.panes", "banner.panes has no pane source")]
    [InlineData("banner.you", "The account has no rail source")]
    [InlineData("panel.tabs", "panel.tabs has no panel source")]
    [InlineData("panel.back", "panel.back has no source")]
    [InlineData("banner.unknown", "Unsupported nav.bar binding")]
    public void A_binding_without_its_source_is_a_note_naming_it(string binding, string note)
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        var bar = Render<NavBar>(p => p.Add(x => x.Bind, ["query", binding]));
        Assert.Equal(note, bar.Find("[role=note]").TextContent);
    }
    [Fact]
    public void Tab_ids_match_the_shared_fixture()
    {
        var strip = Strip(Tabs() with { Content = builder => { builder.OpenElement(0, "span"); builder.AddContent(1, "Panel body"); builder.CloseElement(); } });
        var parser = new AngleSharp.Html.Parser.HtmlParser();
        var document = parser.ParseDocument(strip.Find(".hl-tabs").OuterHtml);
        var rendered = document.QuerySelector(".hl-tabs")!;
        ParityFixture.CanonicalizeIds(rendered);
        var actualDocument = parser.ParseDocument("<div>" + rendered.QuerySelector("[role=tablist]")!.OuterHtml + rendered.QuerySelector("[role=tabpanel]")!.OuterHtml + "</div>");
        var actual = actualDocument.QuerySelector("body > div")!;
        actual.MarkupMatches(ParityFixture.Read("nav-bar-tabs.html"));
    }

    [Fact]
    public void Canonicalization_preserves_app_ids_and_rejects_missing_references()
    {
        var parser = new AngleSharp.Html.Parser.HtmlParser();
        var root = parser.ParseDocument("<div><button role='tab' id='hl-tabs-x-tab-a' aria-controls='hl-tabs-x-panel' aria-describedby='app' aria-owns='hl-tabs-x-panel app'></button><div role='tabpanel' id='hl-tabs-x-panel' aria-labelledby='hl-tabs-x-tab-a'></div><label for='app'></label><a href='#hl-tabs-x-panel'></a><p id='app'></p></div>").QuerySelector("body > div")!;
        ParityFixture.CanonicalizeIds(root);
        Assert.Equal("id-2 app", root.QuerySelector("button")!.GetAttribute("aria-owns"));
        Assert.Equal("#id-2", root.QuerySelector("a")!.GetAttribute("href"));
        Assert.Equal("app", root.QuerySelector("label")!.GetAttribute("for"));
        root.QuerySelector("label")!.SetAttribute("for", "missing");
        Assert.ThrowsAny<Exception>(() => ParityFixture.CanonicalizeIds(root));
    }
}
