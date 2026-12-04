using Harborline.App.Blazor.ReferenceHost.Blocks;
using Microsoft.Extensions.DependencyInjection;

namespace Harborline.App.Blazor.Tests;

public sealed class BlockDataScopeTests
{
    [Fact]
    public async Task Two_circuits_get_independent_block_data()
    {
        var type = typeof(BlockData);
        var services = new ServiceCollection();
        services.AddScoped(type);
        using var provider = services.BuildServiceProvider();
        using var first = provider.CreateScope();
        using var second = provider.CreateScope();
        var firstData = (BlockData)first.ServiceProvider.GetRequiredService(type);
        var secondData = (BlockData)second.ServiceProvider.GetRequiredService(type);
        Assert.NotSame(firstData, secondData);
        var api = new FixtureApi();
        var client = api.Client();
        var observer = new NoAccountInstallObserver();
        await new BlockDataBoot(client, observer, firstData).ReadyAsync();
        await new BlockDataBoot(client, observer, secondData).ReadyAsync();
        Assert.Equal(2, api.Requests.Count(request => request.Method == "GET" && request.Url.EndsWith("/account", StringComparison.Ordinal)));
        await firstData.SwitchOrganizationAsync("lakeside");
        Assert.Equal("lakeside", firstData.Account.CurrentOrganizationId);
        Assert.Equal("meridian", secondData.Account.CurrentOrganizationId);
    }
}
