using Harborline.UIAdapters.Blazor;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Admin.Configuration;
using Harborline.App.Blazor.ReferenceHost.Workshop;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.Extensions.Options;
using System.Net;
using System.Net.Sockets;

var builder = WebApplication.CreateBuilder(args);
builder.Services.Insert(0, ServiceDescriptor.Singleton<IConfigureOptions<KestrelServerOptions>, LoopbackEndpointGuard>());
builder.Services.AddRazorComponents().AddInteractiveServerComponents();
builder.Services.AddAuthorization();
// The platform UI package ships its own DI registration. Its app layout injects
// IMediaQueryObserver, so composing platform components without this throws at render.
builder.Services.AddHarborlineUiAdapters();

// Ticket 093. The local node's listener gate is gate-all-by-default, so an admin HTTP client that
// presents nothing gets 401 and the surface shows an error where data should be. This lane is
// server-rendered, so the credential stays in server configuration and never reaches the browser.
// Set LocalNode:SessionToken (env: LocalNode__SessionToken) to the same per-boot token the node was
// started with. Absent, the clients behave exactly as before - which is correct against a node
// running in un-enforced dev mode.
var localNodeSessionToken = builder.Configuration["LocalNode:SessionToken"];
void ConfigureNodeClient(HttpClient client, string baseUrl)
{
    client.BaseAddress = new Uri(baseUrl);
    if (!string.IsNullOrWhiteSpace(localNodeSessionToken))
    {
        client.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", localNodeSessionToken);
    }
}
var workshopBaseUrl = builder.Configuration["Workshop:BaseUrl"];
if (!string.IsNullOrWhiteSpace(workshopBaseUrl))
{
    builder.Services.AddHttpClient<IWorkshopCatalogueClient, HttpWorkshopCatalogueClient>(
        client => ConfigureNodeClient(client, workshopBaseUrl));
    // T-460. The configuration activation routes are served by the same local node as the Workshop
    // catalogue, so this surface reuses that origin and the existing server-side credential rather
    // than introducing a second configured base URL and a second token source.
    builder.Services.AddHttpClient<IConfigurationActivationClient, HttpConfigurationActivationClient>(
        client => ConfigureNodeClient(client, workshopBaseUrl));
    // T-668. The proposed-change routes are served by the same local node, for the same reason.
    builder.Services.AddHttpClient<IConfigurationProposalClient, HttpConfigurationProposalClient>(
        client => ConfigureNodeClient(client, workshopBaseUrl));
    // T-1317. The shell's pages, settings catalogue and account come from the same node, for the same reason.
    builder.Services.AddHttpClient<IMockDataClient, HttpMockDataClient>(client => ConfigureNodeClient(client, workshopBaseUrl));
}
else
{
    throw new InvalidOperationException(
        "Workshop catalogue client is not configured: set Workshop:BaseUrl (env: Workshop__BaseUrl) to the local node origin.");
}
// Authorization writes are security-sensitive, so its fixture is an explicit opt-in.
// The HTTP client uses ConfigureNodeClient and therefore the existing server-side session
// credential; this surface introduces no second token source.
var authorizationAdminBaseUrl = builder.Configuration["AuthorizationAdmin:BaseUrl"];
if (!string.IsNullOrWhiteSpace(authorizationAdminBaseUrl))
{
    builder.Services.AddHttpClient<IPackNavigationClient, HttpPackNavigationClient>(
        client => ConfigureNodeClient(client, authorizationAdminBaseUrl));
    builder.Services.AddHttpClient<IAuthorizationAdminClient, HttpAuthorizationAdminClient>(
        client => ConfigureNodeClient(client, authorizationAdminBaseUrl));
}
else if (builder.Configuration.GetValue<bool>("AuthorizationAdmin:UseFixture"))
{
    builder.Services.AddSingleton<IAuthorizationAdminClient, FixtureAuthorizationAdminClient>();
    builder.Services.AddSingleton<IPackNavigationClient, FixturePackNavigationClient>();
}
else
{
    throw new InvalidOperationException(
        "Authorization admin client is not configured: set AuthorizationAdmin:BaseUrl (env: AuthorizationAdmin__BaseUrl) "
        + "to the local node origin, or set AuthorizationAdmin:UseFixture=true to explicitly opt in to "
        + "the serverless fixture client.");
}

// T-1317. Told when an organization switch is about to install its account; the host has nothing to do there.
builder.Services.AddSingleton<IAccountInstallObserver, NoAccountInstallObserver>();
// T-1317. Boot.razor reads and installs the shell's data through it on the first page load, so the host starts without the node.
builder.Services.AddScoped<BlockData>();
builder.Services.AddScoped<BlockDataBoot>();

var app = builder.Build();

var schemes = app.Services.GetService<IAuthenticationSchemeProvider>();
var authenticationConfigured = schemes is not null && (await schemes.GetAllSchemesAsync()).Any();
if (!authenticationConfigured)
{
    var addresses = (builder.Configuration["urls"] ?? "http://localhost:5000").Split(';', StringSplitOptions.RemoveEmptyEntries);
    var endpoints = builder.Configuration.GetSection("Kestrel:Endpoints").GetChildren().ToArray();
    bool IsNotLoopback(string address) =>
        !Uri.TryCreate(address, UriKind.Absolute, out var uri) ||
        !(string.Equals(uri.Host, "localhost", StringComparison.OrdinalIgnoreCase) ||
          IPAddress.TryParse(uri.Host, out var ip) && IPAddress.IsLoopback(ip));
    if (!string.IsNullOrEmpty(builder.Configuration["http_ports"]) || !string.IsNullOrEmpty(builder.Configuration["https_ports"]) ||
        addresses.Any(IsNotLoopback) || endpoints.Any(endpoint => IsNotLoopback(endpoint["Url"] ?? "")))
        throw new InvalidOperationException("Non-loopback listening requires authentication.");
}

if (authenticationConfigured)
{
    app.UseAuthentication();
    app.Use(async (context, next) =>
    {
        if (context.User.Identity?.IsAuthenticated != true) await context.ChallengeAsync();
        else await next(context);
    });
    app.UseAuthorization();
}
app.UseAntiforgery();
app.MapStaticAssets();
var components = app.MapRazorComponents<App>().AddInteractiveServerRenderMode();
if (authenticationConfigured) components.RequireAuthorization();
app.Run();

sealed class LoopbackEndpointGuard(IServiceProvider services) : IConfigureOptions<KestrelServerOptions>
{
    public void Configure(KestrelServerOptions options) => options.ConfigureEndpointDefaults(endpoint =>
    {
        var schemes = services.GetService<IAuthenticationSchemeProvider>();
        if (schemes is not null && schemes.GetAllSchemesAsync().GetAwaiter().GetResult().Any()) return;
        if (endpoint.EndPoint is IPEndPoint ip && IPAddress.IsLoopback(ip.Address)) return;
        if (endpoint.EndPoint is UnixDomainSocketEndPoint) return;
        throw new InvalidOperationException("Non-loopback listening requires authentication.");
    });
}
