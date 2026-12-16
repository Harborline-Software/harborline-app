using System.Text.RegularExpressions;
using Xunit.Abstractions;

namespace Harborline.App.Tests;

public sealed class RulesOutcomeFenceArchTests(ITestOutputHelper output)
{
    private static readonly string[] Roots = ["apps/react/src", "apps/blazor"];
    private static readonly HashSet<string> Extensions = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".cs", ".razor", ".html"];
    private static readonly HashSet<string> ExcludedDirectories = ["bin", "obj", "dist", "node_modules", "wwwroot", "scripts", "__tests__", "tests"];

    // DES-0014 A1 / DES-0018 §9 A1: a reviewable banned-symbol lint fence.
    // Package references are banned even when aliased or split across import lines. Evaluator
    // symbols and entry points also catch unqualified uses after a using/import elsewhere.
    // Producer-owned UI authoring diagnostics are outside Roots (DES-0018 §10 ruling 6).
    // This is source-text lint, not semantic data-flow analysis or a security boundary.
    private static readonly string[] BannedSymbols =
    [
        @"@harborline-software/rule-engine\b",
        @"\bHarborline\s*\.\s*Foundation\s*\.\s*RuleEngine\b",
        @"\b(?:I?RuleEvaluator|I?GuardEvaluator|StandingEvaluator|I?FormRuleGraph|HarborlineJsonLogic|RecordWriteRules|RecordDerivedFields)\b",
        @"\b(?:evaluateInstance|evaluateGuard|evaluateValue|evaluateSetAsync)\b",
        // Named local derivations, including camel/Pascal case and snake_case. A response read,
        // deserialization, display, or authoring definition is allowed; invoking or declaring a
        // computation of its verdict is not. The verbs/nouns here are the declared lint contract.
        @"\b(?:evaluate|compute|calculate|derive|resolve)_?(?:rule_?outcomes?|rules?|standings?|refusals?)(?:_?async)?\b",
        @"\b(?:rule_?outcomes?|standings?|refusals?)_?(?:evaluate|compute|calculate|derive|resolve)(?:_?async)?\b",
        @"\bnew\s+(?:RuleOutcome|StandingDecision|StandingRowOutcome|StandingSetResult|RecordRuleRefusal)\b",
        @"\bRuleOutcome\s*\.\s*(?:OfValidity|OfValue|OfVisibility|OfPresentation|OfOptions)\b"
    ];
    private static readonly Regex Derivation = new(string.Join("|", BannedSymbols),
        RegexOptions.CultureInvariant | RegexOptions.IgnoreCase);

    // Admit only exact paths with an exact positive finding count and an admitting ticket/design.
    private static readonly Dictionary<string, (int Count, string Reason)> AllowList = [];

    [Fact]
    public void RulesOutcomeFence_lane_sources_read_outcomes_without_local_derivation()
    {
        var (findings, counts) = Scan(LaneSourceScanner.LocateHostSourceRoot());
        foreach (var sourceRoot in Roots)
            output.WriteLine($"{sourceRoot}: {counts[sourceRoot]} source files");
        output.WriteLine($"Findings: {findings.Count}; allow-list rows: {AllowList.Count}");
        AssertScanned(counts);
        AssertAllowed(findings, AllowList);
    }

    [Fact]
    public void RulesOutcomeFence_rejects_empty_lane_roots()
    {
        WithPlantedRoot(root =>
        {
            File.WriteAllText(Path.Combine(root, "apps/react/src/read.ts"), "const standing = response.standing;");
            var (findings, counts) = Scan(root);
            Assert.Empty(findings);
            var exception = Assert.Throws<Xunit.Sdk.AllException>(() => AssertScanned(counts));
            Assert.Contains("apps/blazor", exception.Message, StringComparison.Ordinal);
            File.Delete(Path.Combine(root, "apps/react/src/read.ts"));
            File.WriteAllText(Path.Combine(root, "apps/blazor/Read.cs"), "var outcome = response.RuleOutcome;");
            (_, counts) = Scan(root);
            exception = Assert.Throws<Xunit.Sdk.AllException>(() => AssertScanned(counts));
            Assert.Contains("apps/react/src", exception.Message, StringComparison.Ordinal);
        });
    }

    [Fact]
    public void RulesOutcomeFence_rejects_planted_lane_derivations()
    {
        WithPlantedRoot(root =>
        {
            // Literal source and physical-line oracles come from the A1 banned behaviours,
            // independently of BannedSymbols and Scan. Both language lanes pass through Scan.
            File.WriteAllLines(Path.Combine(root, "apps/react/src/planted.ts"),
            [
                "import { GuardEvaluator as Local } from",
                "  '@harborline-software/rule-engine';",
                "const result = graph.evaluateInstance(instance);",
                "const standing = computeStanding(record);",
                "const outcome = deriveRuleOutcome(record);",
                "const refusal = calculateRefusal(record);",
                "const read = response.ruleOutcome;",
                "const refusalText = response.refusal;"
            ]);
            File.WriteAllLines(Path.Combine(root, "apps/blazor/Planted.razor"),
            [
                "@using Harborline.Foundation.RuleEngine",
                "@code {",
                "var validity = guard.EvaluateGuard(rule, context);",
                "var standing = evaluator.EvaluateSetAsync(definition, record);",
                "var outcome = ComputeRuleOutcome(record);",
                "var refusal = DeriveRefusal(record);",
                "var read = response.Standing;",
                "}"
            ]);
            var (findings, counts) = Scan(root);
            AssertScanned(counts);
            Assert.Equal(new[]
            {
                ("apps/blazor/Planted.razor", 1), ("apps/blazor/Planted.razor", 3),
                ("apps/blazor/Planted.razor", 4), ("apps/blazor/Planted.razor", 5),
                ("apps/blazor/Planted.razor", 6),
                ("apps/react/src/planted.ts", 1), ("apps/react/src/planted.ts", 2),
                ("apps/react/src/planted.ts", 3), ("apps/react/src/planted.ts", 4),
                ("apps/react/src/planted.ts", 5), ("apps/react/src/planted.ts", 6)
            }, findings);
            var exception = Assert.Throws<Xunit.Sdk.TrueException>(() => AssertAllowed(findings, []));
            Assert.Contains("apps/react/src/planted.ts:4", exception.Message, StringComparison.Ordinal);
            Assert.Contains("apps/blazor/Planted.razor:6", exception.Message, StringComparison.Ordinal);
        });
    }

    [Theory]
    [InlineData("const result = engine.evaluateValue(rule, context);")]
    [InlineData("StandingEvaluator evaluator;")]
    [InlineData("IFormRuleGraph graph;")]
    [InlineData("const evaluateRule = record => record.amount > 0;")]
    [InlineData("bool ComputeStanding(Record record) => record.Amount > 0;")]
    [InlineData("const rule_outcome_derive = record => record.amount;")]
    [InlineData("const resolve_refusal = record => record.amount < 0;")]
    [InlineData("var outcome = new RuleOutcome();")]
    [InlineData("var outcome = RuleOutcome.OfValue(id, target, value);")]
    [InlineData("var result = new StandingSetResult();")]
    [InlineData("RecordDerivedFields.Derive(record, calculations, closure);")]
    public void RulesOutcomeFence_reports_banned_symbol_forms(string source)
    {
        WithPlantedRoot(root =>
        {
            File.WriteAllText(Path.Combine(root, "apps/react/src/planted.ts"), source);
            var (findings, _) = Scan(root);
            Assert.Equal(new[] { ("apps/react/src/planted.ts", 1) }, findings);
        });
    }

    [Fact]
    public void RulesOutcomeFence_allows_response_reads_and_excludes_test_and_build_sources()
    {
        WithPlantedRoot(root =>
        {
            File.WriteAllLines(Path.Combine(root, "apps/react/src/read.tsx"),
                ["const { standing, ruleOutcome, refusal } = response;", "return <p>{refusal.code}</p>;"]);
            File.WriteAllLines(Path.Combine(root, "apps/blazor/Read.razor"),
                ["@response.Standing", "@response.RuleOutcome", "@response.Refusal.Code"]);
            foreach (var sourceRoot in Roots)
            {
                foreach (var excluded in ExcludedDirectories)
                {
                    var directory = Path.Combine(root, sourceRoot, excluded);
                    Directory.CreateDirectory(directory);
                    File.WriteAllText(Path.Combine(directory, "planted.cs"), "ComputeStanding(record);");
                }
                File.WriteAllText(Path.Combine(root, sourceRoot, "planted.test.ts"), "DeriveRefusal(record);");
                File.WriteAllText(Path.Combine(root, sourceRoot, "planted.spec.cs"), "DeriveRefusal(record);");
            }
            var (findings, counts) = Scan(root);
            Assert.Empty(findings);
            Assert.Equal(1, counts["apps/react/src"]);
            Assert.Equal(1, counts["apps/blazor"]);
            AssertAllowed(findings, []);
        });
    }

    [Fact]
    public void RulesOutcomeFence_allow_list_rejects_unlisted_stale_and_changed_counts()
    {
        var findings = new List<(string Path, int Line)> { ("apps/react/src/planted.ts", 7) };
        var exception = Assert.Throws<Xunit.Sdk.TrueException>(() => AssertAllowed(findings, []));
        Assert.Contains("apps/react/src/planted.ts:7", exception.Message, StringComparison.Ordinal);
        Assert.Contains("DES-0018 §9 A1", exception.Message, StringComparison.Ordinal);
        AssertAllowed(findings, new() { ["apps/react/src/planted.ts"] = (1, "T-487 / DES-0018 §9 A1") });
        Assert.Throws<Xunit.Sdk.TrueException>(() => AssertAllowed([], new() { ["apps/react/src/planted.ts"] = (1, "T-487") }));
        Assert.Throws<Xunit.Sdk.TrueException>(() => AssertAllowed(findings, new() { ["apps/react/src/planted.ts"] = (2, "T-487") }));
        Assert.Throws<Xunit.Sdk.AllException>(() => AssertAllowed(findings, new() { ["apps/react/src/planted.ts"] = (1, "temporary") }));
        Assert.Throws<Xunit.Sdk.AllException>(() => AssertAllowed([], new() { ["apps/react/src/planted.ts"] = (0, "T-487") }));
    }

    private static void AssertScanned(Dictionary<string, int> counts) =>
        Assert.All(Roots, sourceRoot => Assert.True(counts[sourceRoot] > 0, $"No source files scanned under {sourceRoot}"));

    private static void AssertAllowed(List<(string Path, int Line)> findings, Dictionary<string, (int Count, string Reason)> allowList)
    {
        // Validate admissions here so planted and normal scans use the same admission rules.
        Assert.All(allowList, row => Assert.True(row.Value.Count > 0 &&
            !string.IsNullOrWhiteSpace(row.Value.Reason) &&
            Regex.IsMatch(row.Value.Reason, @"\b(?:T-\d+|DES-\d+)\b", RegexOptions.CultureInvariant),
            $"Missing positive count or admission ticket/design clause: {row.Key}"));
        var actual = findings.GroupBy(finding => finding.Path).ToDictionary(group => group.Key, group => group.Count());
        var matches = actual.Count == allowList.Count && allowList.All(row => actual.TryGetValue(row.Key, out var count) && count == row.Value.Count);
        Assert.True(matches, "DES-0018 §9 A1: the app reads rule outcomes, standings and refusals. " +
            "Admit a path with an allow-list row, exact count and its ticket or design clause.\n" +
            string.Join("\n", findings.Select(finding => $"{finding.Path}:{finding.Line}")) +
            "\nAllow-list rows: " + string.Join(", ", allowList.Select(row => $"{row.Key} ({row.Value.Count})")));
    }

    private static (List<(string Path, int Line)> Findings, Dictionary<string, int> Counts) Scan(string root)
    {
        var findings = new List<(string Path, int Line)>();
        var counts = new Dictionary<string, int>();
        foreach (var sourceRoot in Roots)
        {
            var directory = Path.Combine(root, sourceRoot);
            var files = Directory.EnumerateFiles(directory, "*", SearchOption.AllDirectories)
                .Where(file => !Path.GetRelativePath(directory, file).Split(Path.DirectorySeparatorChar).SkipLast(1).Any(ExcludedDirectories.Contains))
                .Where(file => Extensions.Contains(Path.GetExtension(file)) && !Regex.IsMatch(Path.GetFileName(file), @"\.(?:test|spec)\."))
                .OrderBy(file => file, StringComparer.Ordinal).ToArray();
            counts[sourceRoot] = files.Length;
            foreach (var file in files)
            {
                var lines = File.ReadAllLines(file);
                for (var index = 0; index < lines.Length; index++)
                {
                    // Scan each physical line independently, as in the shell telemetry fence.
                    // Conservatively include comments/strings rather than hide a later use.
                    if (Derivation.IsMatch(lines[index]))
                        findings.Add((Path.GetRelativePath(root, file).Replace(Path.DirectorySeparatorChar, '/'), index + 1));
                }
            }
        }
        return (findings.OrderBy(finding => finding.Path, StringComparer.Ordinal).ThenBy(finding => finding.Line).ToList(), counts);
    }

    private static void WithPlantedRoot(Action<string> assertion)
    {
        var root = Path.Combine(Path.GetTempPath(), "harborline", "t487", $"rules-outcome-fence-{Guid.NewGuid():N}");
        try
        {
            foreach (var sourceRoot in Roots) Directory.CreateDirectory(Path.Combine(root, sourceRoot));
            assertion(root);
        }
        finally { Directory.Delete(root, recursive: true); }
    }
}
