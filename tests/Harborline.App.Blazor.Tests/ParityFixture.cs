using AngleSharp.Dom;
using System.Text.RegularExpressions;

namespace Harborline.App.Blazor.Tests;

internal static class ParityFixture
{
    public static string Read(string name)
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Harborline.App.slnx"))) root = root.Parent;
        return File.ReadAllText(Path.Combine(root!.FullName, "tests/fixtures", name));
    }
    public static void CanonicalizeIds(IElement root)
    {
        var elements = new[] { root }.Concat(root.QuerySelectorAll("*")).ToArray();
        var ids = elements.Select(element => element.GetAttribute("id")).Where(id => id is not null).ToHashSet(StringComparer.Ordinal);
        var generated = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var element in elements)
        {
            var id = element.GetAttribute("id");
            if (id is not null && Regex.IsMatch(id, @"^hl-tabs-.+-(?:tab-.+|panel)$") && element.GetAttribute("role") is "tab" or "tabpanel")
                if (!generated.ContainsKey(id)) generated.Add(id, $"id-{generated.Count + 1}");
        }
        foreach (var element in elements)
        {
            var id = element.GetAttribute("id");
            if (id is not null && generated.TryGetValue(id, out var canonical)) element.SetAttribute("id", canonical);
            foreach (var name in new[] { "aria-controls", "aria-labelledby", "aria-describedby", "aria-owns", "for", "href" })
            {
                var value = element.GetAttribute(name);
                if (string.IsNullOrEmpty(value) || (name == "href" && !value.StartsWith('#'))) continue;
                var references = name == "href" ? [value[1..]] : value.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
                foreach (var reference in references) Assert.True(ids.Contains(reference), $"Missing id reference: {reference}");
                element.SetAttribute(name, (name == "href" ? "#" : "") + string.Join(" ", references.Select(reference => generated.GetValueOrDefault(reference, reference))));
            }
        }
    }
}
