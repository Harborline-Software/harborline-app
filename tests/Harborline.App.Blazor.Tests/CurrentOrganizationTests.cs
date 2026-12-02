using Bunit;
using Harborline.App.Blazor.ReferenceHost;
using Harborline.App.Blazor.ReferenceHost.Admin.Authorization;
using Harborline.App.Blazor.ReferenceHost.Blocks;
using Harborline.App.Blazor.ReferenceHost.Navigation;
using Harborline.UIAdapters.Blazor;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

/// <summary>It reinstalls the process-wide BlockData, so it runs alone, after the parallel tests.</summary>
[CollectionDefinition(nameof(BlockDataInstall), DisableParallelization = true)]
public sealed class BlockDataInstall;

/// <summary>The shell opens in the organization the API names as current. Mirrors apps/react/src/__tests__/avatar.test.tsx.</summary>
[Collection(nameof(BlockDataInstall))]
public sealed class CurrentOrganizationTests : BunitContext
{
    [Fact]
    public async Task The_shell_opens_in_the_organization_the_API_names_as_current()
    {
        var client = FixtureApi.Shared.Client();
        var data = await client.ReadAsync();
        BlockData.Install(data with { Account = data.Account with { CurrentOrganizationId = "lakeside" } }, client);
        try
        {
            Services.AddHarborlineUiAdapters();
            Services.AddSingleton<IAuthorizationAdminClient>(new FixtureAuthorizationAdminClient());
            Services.AddSingleton<IPackNavigationClient>(new FixturePackNavigationClient());
            JSInterop.Mode = JSRuntimeMode.Loose;
            JSInterop.SetupViewport(1400);
            var shell = Render<Shell>();
            Assert.Equal("Lakeside Property Trust", shell.Find("[data-pane='navigation'] .happ-rail__tenant").TextContent.Trim());
        }
        finally
        {
            BlockData.Install(data, client);
        }
    }
}
