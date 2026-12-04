using Bunit;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Harborline.App.Blazor.Tests;

/// <summary>The Banner's page title is a banner.title block, as in the prototype's crumbs(). Mirrors BannerTitle.test.tsx.</summary>
public sealed class BannerTitleTests : BunitContext
{
    [Fact]
    public void Emits_the_shared_banner_title_markup()
    {
        var banner = Draw(new([new("Tasks", "/tasks"), new("Replace filter")], "T", "MC", "Meridian Campus Group", default));
        banner.Find("[data-block-kind='banner.title']").MarkupMatches(ParityFixture.Read("banner-title.html"));
    }

    [Fact]
    public void Breadcrumb_styles_are_scoped_to_the_banner()
    {
        var css = BlockData.BannerTitleCss;
        Assert.DoesNotContain(", :is(.hl-breadcrumb", css, StringComparison.Ordinal);
        Assert.DoesNotContain("\na.hl-breadcrumb", css, StringComparison.Ordinal);
        Assert.DoesNotContain("\n:is(.hl-breadcrumb", css, StringComparison.Ordinal);
    }

    [Fact]
    public void The_navigation_bridge_connects_once_and_disconnects_when_the_model_disappears()
    {
        var module = JSInterop.SetupModule("./breadcrumb-navigation.js");
        module.Mode = JSRuntimeMode.Loose;
        var model = new BannerTitleModel([new("Home")], "H", "MC", "Meridian", default);
        var banner = Render<CascadingValue<BannerTitleModel>>(p => p.Add(x => x.Value, model).AddChildContent<BannerTitle>());
        banner.Render(p => p.Add(x => x.Value, model with { TenantName = "Updated" }).AddChildContent<BannerTitle>());
        Assert.Single(module.Invocations, call => call.Identifier == "connect");
        banner.Render(p => p.Add(x => x.Value, null!).AddChildContent<BannerTitle>());
        Assert.Single(module.Invocations, call => call.Identifier == "disconnect");
    }

    [Fact]
    public async Task Replacing_the_breadcrumb_during_connect_rebinds_the_navigation_bridge()
    {
        var module = JSInterop.SetupModule("./breadcrumb-navigation.js");
        module.Mode = JSRuntimeMode.Loose;
        var rebound = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var calls = 0;
        var connect = module.SetupVoid("connect", _ => { if (Interlocked.Increment(ref calls) == 2) rebound.TrySetResult(); return true; });
        var model = new BannerTitleModel([new("Home")], "H", "MC", "Meridian", default);
        var banner = Render<CascadingValue<BannerTitleModel>>(p => p.Add(x => x.Value, model).AddChildContent<BannerTitle>());
        var original = banner.Find("[data-banner-title]");
        banner.Render(p => p.Add(x => x.Value, null!).AddChildContent<BannerTitle>());
        banner.Render(p => p.Add(x => x.Value, model).AddChildContent<BannerTitle>());
        Assert.NotSame(original, banner.Find("[data-banner-title]"));
        Assert.Single(module.Invocations, call => call.Identifier == "connect");
        connect.SetVoidResult();
        await rebound.Task.WaitAsync(TimeSpan.FromSeconds(3));
        Assert.Equal("[data-banner-title]", module.Invocations.Last(call => call.Identifier == "connect").Arguments[0]);
    }

    [Fact]
    public async Task Disposing_during_import_releases_the_late_module_without_connecting()
    {
        var import = new DeferredImport(call => call.Identifier == "import" && Equals(call.Arguments[0], "./breadcrumb-navigation.js"));
        JSInterop.AddInvocationHandler(import);
        var module = new ModuleReference();
        var banner = Render<CascadingValue<BannerTitleModel>>(p => p.Add(x => x.Value,
            new BannerTitleModel([new("Home")], "H", "MC", "Meridian", default)).AddChildContent<BannerTitle>());
        var component = banner.FindComponent<BannerTitle>().Instance;
        var disposing = banner.InvokeAsync(() => component.DisposeAsync().AsTask());
        import.SetResult(module);
        await disposing;
        banner.WaitForAssertion(() => Assert.Equal(1, module.Disposals));
        Assert.Empty(module.Interop.Invocations);
    }

    [Fact]
    public async Task A_failed_connect_does_not_prevent_a_later_render_from_connecting()
    {
        var module = JSInterop.SetupModule("./breadcrumb-navigation.js");
        module.Mode = JSRuntimeMode.Loose;
        var first = module.SetupVoid("connect", _ => true);
        var model = new BannerTitleModel([new("Home")], "H", "MC", "Meridian", default);
        var banner = Render<CascadingValue<BannerTitleModel>>(p => p.Add(x => x.Value, model).AddChildContent<BannerTitle>());
        first.SetException(new JSException("connect failed"));
        var next = module.SetupVoid("connect", _ => true);
        next.SetVoidResult();
        banner.Render(p => p.Add(x => x.Value, model with { TenantName = "Updated" }).AddChildContent<BannerTitle>());
        banner.WaitForAssertion(() => Assert.Equal(2, module.Invocations.Count(call => call.Identifier == "connect")));
        await Task.CompletedTask;
    }

    [Fact]
    public async Task Disposing_during_connect_waits_and_disconnects()
    {
        var module = JSInterop.SetupModule("./breadcrumb-navigation.js");
        module.Mode = JSRuntimeMode.Loose;
        var connect = module.SetupVoid("connect", _ => true);
        var banner = Render<CascadingValue<BannerTitleModel>>(p => p.Add(x => x.Value,
            new BannerTitleModel([new("Home")], "H", "MC", "Meridian", default)).AddChildContent<BannerTitle>());
        var disposing = banner.InvokeAsync(() => banner.FindComponent<BannerTitle>().Instance.DisposeAsync().AsTask());
        Assert.False(disposing.IsCompleted);
        connect.SetVoidResult();
        await disposing.WaitAsync(TimeSpan.FromSeconds(3));
        Assert.Single(module.Invocations, call => call.Identifier == "disconnect");
    }

    private sealed class DeferredImport(InvocationMatcher matcher) : JSRuntimeInvocationHandler<IJSObjectReference>(matcher, false);
    private sealed class ModuleReference : IJSObjectReference
    {
        public BunitJSInterop Interop { get; } = new() { Mode = JSRuntimeMode.Loose };
        public int Disposals { get; private set; }
#pragma warning disable BL0016 // This fake forwards calls to bUnit's in-memory runtime.
        public ValueTask<T> InvokeAsync<T>(string identifier, object?[]? args) => Interop.JSRuntime.InvokeAsync<T>(identifier, args);
        public ValueTask<T> InvokeAsync<T>(string identifier, CancellationToken token, object?[]? args) => Interop.JSRuntime.InvokeAsync<T>(identifier, token, args);
#pragma warning restore BL0016
        public ValueTask DisposeAsync() { Disposals++; return ValueTask.CompletedTask; }
    }
    [Fact]
    public void The_Banner_trail_uses_platform_Breadcrumb_and_its_leading_slot()
    {
        var banner = Draw(new([new("Tasks", "/tasks"), new("Replace filter")], "T", "MC", "Meridian Campus Group", default));
        Assert.NotNull(banner.Find(".hl-breadcrumb .hl-breadcrumb__leading .happ-crumbs__icon"));
        Assert.Equal([("A", "Tasks"), ("SPAN", "/Replace filter")], banner.FindAll(".hl-breadcrumb__item")
            .Select(item => (item.QuerySelector("a, [aria-current]")!.TagName, item.TextContent)));
    }

    [Fact]
    public async Task A_record_trail_is_the_list_as_a_link_a_slash_and_the_record_as_the_bold_current_page()
    {
        string? went = null;
        var banner = Draw(new([new("Tasks", "/tasks"), new("Replace filter")], "T", "MC", "Meridian Campus Group", EventCallback.Factory.Create<string>(this, href => went = href)));
        var nav = banner.Find("[data-block-kind='banner.title'] nav[aria-label='You are here']");
        Assert.Equal(["Tasks", "/Replace filter"], nav.QuerySelectorAll(".hl-breadcrumb__item").Select(item => item.TextContent));
        Assert.Equal("T", nav.QuerySelector(".happ-crumbs__icon")!.GetAttribute("data-initials"));
        Assert.Equal("/tasks", nav.QuerySelector("a")!.GetAttribute("href"));
        Assert.Equal("page", nav.QuerySelector("[aria-current]")!.GetAttribute("aria-current"));
        await banner.FindComponent<BannerTitle>().Instance.Follow("/tasks");
        Assert.Equal("/tasks", went);
    }

    [Fact]
    public void The_tenant_mark_and_name_lead_then_a_slash_when_the_rail_is_compact()
    {
        var banner = Draw(new([new("Home")], null, "MC", "Meridian Campus Group", default));
        Assert.Equal("MCMeridian Campus Group/", banner.Find(".hl-breadcrumb__leading").TextContent);
        Assert.Equal("Home", banner.Find("[aria-current=page]").TextContent);
    }

    private IRenderedComponent<CascadingValue<BannerTitleModel>> Draw(BannerTitleModel model)
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.SetupModule("./breadcrumb-navigation.js");
        return Render<CascadingValue<BannerTitleModel>>(p => p.Add(x => x.Value, model)
            .AddChildContent<BlockRegistry>(registry => registry.Add(x => x.Page, FixtureApi.Data.Banner with { Blocks = FixtureApi.Data.Banner.Blocks.Where(block => block.Kind == "banner.title").ToArray() })));
    }
}
