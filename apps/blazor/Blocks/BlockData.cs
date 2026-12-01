using System.Reflection;
using System.Text.Json;

namespace Harborline.App.Blazor.ReferenceHost.Blocks;

public sealed record BlockDefinition(string Id, string Kind, string? Title = null, string[]? Bind = null, JsonElement? Options = null, BlockDisplay? Display = null);
public sealed record BlockDisplay(IReadOnlyList<BlockView>? Views = null);
public sealed record BlockView(string Id, string Label, IReadOnlyList<BlockDefinition> Blocks, string? Icon = null);
public sealed record PatientRecord(string Id, string Name, string Status);
public sealed record BlockPage(string Id, IReadOnlyList<BlockDefinition> Blocks, IReadOnlyList<PatientRecord> Records);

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
    public static BlockPage Patients { get; } = Read<BlockPage>("patients");
}
