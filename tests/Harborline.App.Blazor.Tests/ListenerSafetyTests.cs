using System.Diagnostics;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

[assembly: HostingStartup(typeof(Harborline.App.Blazor.Tests.TestAuthenticationStartup))]

namespace Harborline.App.Blazor.Tests;

public sealed class ListenerSafetyTests
{
    [Theory]
    [InlineData("http://0.0.0.0:0", false, false, false)]
    [InlineData("http://127.0.0.1:0", false, true, false)]
    [InlineData("http://0.0.0.0:0", true, true, false)]
    [InlineData("http://127.0.0.1:0", false, false, true)]
    public async Task Host_enforces_listener_policy(string url, bool authenticated, bool starts, bool configuredListener)
    {
        var app = Path.Combine(AppContext.BaseDirectory, "Harborline.App.Blazor.ReferenceHost.dll");
        var info = new ProcessStartInfo("dotnet") { RedirectStandardOutput = true, RedirectStandardError = true };
        info.ArgumentList.Add(app);
        info.Environment["ASPNETCORE_URLS"] = url;
        info.Environment["Workshop__BaseUrl"] = "http://127.0.0.1:1";
        info.Environment["AuthorizationAdmin__UseFixture"] = "true";
        if (authenticated || configuredListener)
        {
            info.Environment["ASPNETCORE_HOSTINGSTARTUPASSEMBLIES"] = typeof(TestAuthenticationStartup).Assembly.GetName().Name;
            info.Environment["DOTNET_ADDITIONAL_DEPS"] = Path.Combine(AppContext.BaseDirectory, "Harborline.App.Blazor.Tests.deps.json");
        }
        if (configuredListener) info.Environment["TEST_UNSAFE_LISTENER"] = "true";
        using var process = Process.Start(info)!;
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        var output = new System.Text.StringBuilder();
        try
        {
            while (await process.StandardOutput.ReadLineAsync(timeout.Token) is { } line)
            {
                output.AppendLine(line);
                if (line.Contains("Now listening on:", StringComparison.Ordinal)) break;
            }
            if (starts)
            {
                Assert.Contains($"Now listening on: {url[..url.LastIndexOf(':')]}:", output.ToString());
                if (authenticated)
                {
                    var address = output.ToString().Split('\n').Single(line => line.Contains("Now listening on:", StringComparison.Ordinal))
                        .Split("Now listening on: ")[1].Trim().Replace("0.0.0.0", "127.0.0.1", StringComparison.Ordinal);
                    using var http = new HttpClient();
                    Assert.Equal(System.Net.HttpStatusCode.Unauthorized, (await http.GetAsync(address, timeout.Token)).StatusCode);
                }
            }
            else
            {
                Assert.DoesNotContain("Now listening on:", output.ToString());
                await process.WaitForExitAsync(timeout.Token);
                var error = await process.StandardError.ReadToEndAsync(timeout.Token);
                Assert.Contains("Non-loopback listening requires authentication", error);
            }
        }
        finally
        {
            if (!process.HasExited) { process.Kill(entireProcessTree: true); await process.WaitForExitAsync(); }
        }
    }
}

public sealed class TestAuthenticationStartup : IHostingStartup
{
    public void Configure(IWebHostBuilder builder)
    {
        if (Environment.GetEnvironmentVariable("TEST_UNSAFE_LISTENER") == "true")
            builder.ConfigureKestrel(options => options.ListenAnyIP(0));
        else
            builder.ConfigureServices(services => services.AddAuthentication("test").AddScheme<AuthenticationSchemeOptions, TestAuthenticationHandler>("test", _ => { }));
    }
}

public sealed class TestAuthenticationHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync() => Task.FromResult(AuthenticateResult.NoResult());
}
