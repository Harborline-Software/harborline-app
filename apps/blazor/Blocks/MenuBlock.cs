using Microsoft.AspNetCore.Components;
using Microsoft.AspNetCore.Components.Routing;
using Microsoft.AspNetCore.Components.Web;

namespace Harborline.App.Blazor.ReferenceHost.Blocks;

/// <summary>
/// A block's menu, opened by its trigger and closed by Escape on the trigger or the menu (focus goes back to the trigger), by a click
/// outside it (its scrim, a transparent layer under the menu) and by a change of page. Account and NavBar's add menu use it;
/// useMenu in apps/react/src/blocks/NavRail.tsx closes them the same way.
/// </summary>
public abstract class MenuBlock : ComponentBase, IDisposable
{
    [Inject] private NavigationManager Navigation { get; set; } = default!;
    private string? page;

    protected bool MenuOpen { get; set; }
    protected ElementReference MenuTrigger { get; set; }

    protected override void OnInitialized()
    {
        page = new Uri(Navigation.Uri).AbsolutePath;
        Navigation.LocationChanged += OnLocationChanged;
    }

    // The page is the path (Navigation/ShellRoute.cs): a push, Back or Forward closes the menu; a query change does not.
    private void OnLocationChanged(object? sender, LocationChangedEventArgs args)
    {
        var next = new Uri(args.Location).AbsolutePath;
        if (next == page) return;
        page = next;
        if (!MenuOpen) return;
        MenuOpen = false;
        _ = InvokeAsync(StateHasChanged);
    }

    protected async Task CloseOnEscapeAsync(KeyboardEventArgs args)
    {
        if (!MenuOpen || args.Key != "Escape") return;
        MenuOpen = false;
        await FocusTriggerAsync();
    }

    protected virtual async Task FocusTriggerAsync()
    {
        try { await MenuTrigger.FocusAsync(); } catch (InvalidOperationException) { }
    }

    protected RenderFragment Scrim => builder =>
    {
        if (!MenuOpen) return;
        builder.OpenElement(0, "div");
        builder.AddAttribute(1, "class", "happ-scrim");
        builder.AddAttribute(2, "aria-hidden", "true");
        builder.AddAttribute(3, "onclick", EventCallback.Factory.Create<MouseEventArgs>(this, () => MenuOpen = false));
        builder.CloseElement();
    };

    public void Dispose()
    {
        Navigation.LocationChanged -= OnLocationChanged;
        GC.SuppressFinalize(this);
    }
}
