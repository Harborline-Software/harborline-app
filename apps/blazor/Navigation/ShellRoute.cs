namespace Harborline.App.Blazor.ReferenceHost.Navigation;

/// <summary>
/// The page an address names, read from identity and never from a label (DES-0008 design.md §11: renaming a thing never changes
/// its address). apps/react/src/navigation/route.ts reads and writes the same paths; change both or neither.
/// <c>/</c> is Home; <c>/&lt;destination&gt;</c> a destination by its navigation item id; <c>/&lt;destination&gt;/&lt;record&gt;</c> a record
/// page; <c>/&lt;destination&gt;/place/&lt;tree&gt;/&lt;path…&gt;</c> a place on a tree (loc or sys) by the tree's own keys. Whether the
/// destination, record or place exists is the caller's to check against its data.
/// </summary>
public abstract record ShellRoute
{
    public sealed record Home : ShellRoute;
    public sealed record List(string Dest) : ShellRoute;
    public sealed record Record(string Dest, string Id) : ShellRoute;
    public sealed record Place(string Dest, string Tree, IReadOnlyList<string> Keys) : ShellRoute
    {
        public bool Equals(Place? other) => other is not null && Dest == other.Dest && Tree == other.Tree && Keys.SequenceEqual(other.Keys);
        public override int GetHashCode() => HashCode.Combine(Dest, Tree, Keys.Count);
    }
    public sealed record NotFound : ShellRoute;

    /// <summary>The destination the route opens, if it names one.</summary>
    public string? Destination => this switch { List list => list.Dest, Record record => record.Dest, Place place => place.Dest, _ => null };

    public static ShellRoute Parse(string path)
    {
        string[] parts;
        try { parts = path.Split('/', StringSplitOptions.RemoveEmptyEntries).Select(Uri.UnescapeDataString).ToArray(); }
        catch (UriFormatException) { return new NotFound(); }
        return parts switch
        {
            [] => new Home(),
            [var dest] => new List(dest),
            [var dest, var record] when record != "place" => new Record(dest, record),
            [var dest, "place", "loc" or "sys", _, ..] => new Place(dest, parts[2], parts[3..]),
            _ => new NotFound(),
        };
    }

    public string Path => this switch
    {
        List list => At(list.Dest),
        Record record => At(record.Dest, record.Id),
        Place place => At([place.Dest, "place", place.Tree, .. place.Keys]),
        _ => "/",
    };

    // Uri.EscapeDataString escapes as encodeURIComponent does for these keys (a space is %20).
    private static string At(params string[] parts) => "/" + string.Join('/', parts.Select(Uri.EscapeDataString));
}
