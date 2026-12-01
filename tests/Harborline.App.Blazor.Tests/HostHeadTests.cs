using Bunit;
using Harborline.App.Blazor.ReferenceHost;

namespace Harborline.App.Blazor.Tests;

/// <summary>The Blazor package ships one stylesheet per module, so the host's head links each module it composes; without page.css and card.css the Page and Card render unstyled.</summary>
public sealed class HostHeadTests : BunitContext
{
    [Theory]
    [InlineData("_content/Harborline.UIAdapters.Blazor/page.css")]
    [InlineData("_content/Harborline.UIAdapters.Blazor/card.css")]
    public void The_head_links_the_page_and_card_stylesheets(string href)
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        ComponentFactories.AddStub<Shell>();
        var app = Render<ReferenceHost.App>();
        Assert.Single(app.FindAll($"link[rel='stylesheet'][href='{href}']"));
    }
}
