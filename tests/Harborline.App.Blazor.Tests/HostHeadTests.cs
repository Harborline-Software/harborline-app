using Bunit;
using Harborline.App.Blazor.ReferenceHost;

namespace Harborline.App.Blazor.Tests;

/// <summary>The Blazor package ships one stylesheet per module, so the host's head links each module it composes and no other; without page.css and card.css the Page and Card render unstyled.</summary>
public sealed class HostHeadTests : BunitContext
{
    [Theory]
    [InlineData("_content/Harborline.UIAdapters.Blazor/page.css")]
    [InlineData("_content/Harborline.UIAdapters.Blazor/card.css")]
    [InlineData("_content/Harborline.UIAdapters.Blazor/icon-button.css")]
    [InlineData("_content/Harborline.UIAdapters.Blazor/separator.css")]
    [InlineData("_content/Harborline.UIAdapters.Blazor/empty-state.css")]
    [InlineData("_content/Harborline.UIAdapters.Blazor/guarded-control.css")]
    [InlineData("_content/Harborline.UIAdapters.Blazor/avatar.css")]
    [InlineData("_content/Harborline.UIAdapters.Blazor/breadcrumb.css")]
    [InlineData("_content/Harborline.UIAdapters.Blazor/tabs.css")]
    [InlineData("_content/Harborline.UIAdapters.Blazor/tooltip.css")]
    [InlineData("_content/Harborline.UIAdapters.Blazor/user-menu.css")]
    public void The_head_links_each_composed_module_stylesheet(string href)
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        ComponentFactories.AddStub<Shell>();
        var app = Render<ReferenceHost.App>();
        Assert.Single(app.FindAll($"link[rel='stylesheet'][href='{href}']"));
    }

    // Modules the host does not compose must not add their stylesheet to every page.
    [Theory]
    [InlineData("_content/Harborline.UIAdapters.Blazor/scheduler.css")]
    public void The_head_links_no_stylesheet_for_a_module_it_does_not_compose(string href)
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        ComponentFactories.AddStub<Shell>();
        var app = Render<ReferenceHost.App>();
        Assert.Empty(app.FindAll($"link[rel='stylesheet'][href='{href}']"));
    }
}
