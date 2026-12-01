using System.Reflection;
using System.Text.Json;

namespace Harborline.App.Blazor.ReferenceHost.Blocks;

public sealed record BlockDefinition(string Id, string Kind, string? Title = null, string[]? Bind = null, JsonElement? Options = null, BlockDisplay? Display = null);
public sealed record BlockDisplay(IReadOnlyList<BlockView>? Views = null, string? Tree = null);
public sealed record BlockView(string Id, string Label, IReadOnlyList<BlockDefinition> Blocks, string? Icon = null);
public sealed record TaskRecord(string Id, string Title, string Status, string Loc, string Sys);
public sealed record BlockPage(string Id, IReadOnlyList<BlockDefinition> Blocks, IReadOnlyList<TaskRecord> Records);

public static class BlockData
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private static T Read<T>(string name)
    {
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream($"Harborline.App.Blocks.{name}.json")
            ?? throw new InvalidOperationException($"Missing block resource: {name}");
        return JsonSerializer.Deserialize<T>(stream, JsonOptions)
            ?? throw new InvalidOperationException($"Invalid block resource: {name}");
    }
    public static IReadOnlyList<string> Kinds { get; } = Read<string[]>("kinds");
    public static BlockPage CampusTasks { get; } = Read<BlockPage>("campus-tasks");
}
