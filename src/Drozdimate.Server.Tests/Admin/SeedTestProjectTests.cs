using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Business.Api.Projects.Export;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Summary;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Idempotency;
using Drozdimate.Server.Tests.Projects;
using MartinDrozdik.DDD.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Drozdimate.Server.Tests.Admin;

/// <summary>
/// <c>POST /api/admin/seeds/test-project</c> (contracts/http-api.md of feature 006, test matrix).
/// </summary>
/// <remarks>
/// The refused callers are in <c>AccessRulesTests</c>.
/// </remarks>
/// <param name="testOutputHelper">The test output.</param>
public sealed class SeedTestProjectTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private const string Url = "/api/admin/seeds/test-project";
    private const string ProjectNameText = "Test project";

    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Creates_the_project_with_the_administrator_as_only_member()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var response = await PostAsync(app);

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Equal(ProjectNameText, model.Name);
        Assert.Equal($"/api/projects/{model.Id}", response.Headers.Location?.AbsolutePath);

        var stored = await ProjectTestData.FindProjectAsync(app, model.Id);
        Assert.NotNull(stored);
        Assert.Equal(me, Assert.Single(stored.Members).UserId);
        Assert.Equal(model.Version, stored.ConcurrencyToken);
        Assert.Equal(model.Id, Assert.Single(await ListAsync(app)).Id);
    }

    [Theory]
    [InlineData("# Customer portal", "a heading")]
    [InlineData("\n\nThe utility supplies", "a paragraph")]
    [InlineData("**84,000 households**", "strong emphasis")]
    [InlineData("*at least 40 %*", "emphasis")]
    [InlineData("\n- Cut calls", "a bullet list")]
    [InlineData("\n1. Sign-in", "a numbered list")]
    [InlineData("[WCAG 2.2 AA](https://", "a link")]
    [InlineData("\n> The billing system", "a quote")]
    [InlineData("`WM-000000-00`", "inline code")]
    [InlineData("\n\n    { \"meter\"", "a code block")]
    [InlineData("\n|--------|", "a table")]
    public async Task The_project_brief_shows_every_kind_of_formatting(string markdown, string kind)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert
        var brief = DocumentsOf(project)[0];
        Assert.Equal("Project brief", brief.Name.Value);
        Assert.True(ContentOf(brief).Contains(markdown, StringComparison.Ordinal), $"The project brief should contain {kind}.");
    }

    [Fact]
    public async Task The_documents_cover_every_situation()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert, numbered as in FR-030 of feature 009. Situation 1 has its own test
        var documents = DocumentsOf(project);
        var current = documents.Where(e => e.State == ProjectDocumentState.Current).ToList();
        Assert.Equal(
            [
                "Project brief",
                "Requirements v2",
                "Requirements v1",
                "Kick-off meeting",
                "Billing interface: how meter readings are sent, corrected or refused, and how invoices are read back",
                "Glossary",
                "Assumptions and open questions",
                "Texts in three languages",
                "Accessibility statement",
            ],
            documents.Select(e => e.Name.Value));
        Assert.All(documents, e => Assert.Equal(me, e.LastChange.UserId));

        var filled = documents.Where(e => ContentOf(e).Length > 0).ToList();
        Assert.Multiple(
            () => AssertDocument(2, documents.Except(current).Single().Name.Value == "Requirements v1"),
            () => AssertDocument(3, documents.Exists(e => e.ShortDescription.Value.Length == 0 && e.Origin.Value.Length == 0 && ContentOf(e).Length == 0)),
            () => AssertDocument(4, filled.Exists(e => e.ShortDescription.Value.Length == 0) && filled.Exists(e => e.Origin.Value.Length == 0)),
            () => AssertDocument(5, documents.Exists(e => e.ShortDescription.Value.Contains("**", StringComparison.Ordinal))),
            () => AssertDocument(6, documents.Exists(e => HasAddress(e.Origin)) && documents.Exists(e => e.Origin.Value.Length > 0 && !HasAddress(e.Origin))),
            () => AssertDocument(7, documents.Exists(e => e.Name.Value.Length == ProjectDocumentLimits.NameMaxLength)),
            () => AssertDocument(8, documents.Exists(e => ContentOf(e).Length >= 10_000)),
            () => AssertDocument(9, documents.Exists(e => e.Origin.Value.Contains("💧", StringComparison.Ordinal)
                && ContentOf(e).Contains("žluťoučký", StringComparison.Ordinal)
                && ContentOf(e).Contains("Дякуємо", StringComparison.Ordinal)
                && ContentOf(e).Contains("<script>", StringComparison.Ordinal))),
            () => AssertDocument(10, documents.Exists(e => e.Name.Value == "Glossary") && documents.Exists(e => e.Name.Value.StartsWith("Assumptions", StringComparison.Ordinal))));
    }

    [Fact]
    public async Task The_boundaries_cover_every_situation()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert, numbered as in FR-009 of feature 010
        var boundaries = BoundariesOf(project);
        var documents = DocumentsOf(project).ToDictionary(e => e.Id);
        var sources = boundaries.Where(e => e.SourceDocumentId is not null).Select(e => documents[e.SourceDocumentId!.Value]).ToList();
        Assert.Equal([(BoundaryType.Constraint, 5), (BoundaryType.Assumption, 5), (BoundaryType.Exclusion, 4)], boundaries.GroupBy(e => e.Type).Select(e => (e.Key, e.Count())));
        Assert.Equal("Personal data must be stored within the EU.", boundaries[0].Text.Value);
        Assert.Equal("A native mobile app.", boundaries[11].Text.Value);

        Assert.Multiple(
            () => AssertBoundary(1, boundaries.GroupBy(e => e.Type).Count(e => e.Count() >= 4) == BoundaryType.InOrder.Count),
            () => AssertBoundary(2, boundaries.DistinctBy(e => (HasDescription(e), e.SourceDocumentId is not null)).Count() == 4),
            () => AssertBoundary(3, sources.Exists(e => e.State == ProjectDocumentState.Current) && sources.Exists(e => e.State == ProjectDocumentState.Outdated)),
            () => AssertBoundary(4, sources.GroupBy(e => e.Id).Any(e => e.Count() >= 3)),
            () => AssertBoundary(5, boundaries.Exists(e => e.Text.Value.Length == ProjectBoundaryLimits.TextMaxLength) && boundaries.Exists(e => e.Text.Value.Length <= 20)),
            () => AssertBoundary(6, boundaries.Exists(e => e.Description.Value.Length >= 1_000 && e.Description.Value.Split("\n\n").Length >= 4)),
            () => AssertBoundary(7, boundaries.Exists(e => e.Text.Value.Contains("<b>důležité</b> 💧", StringComparison.Ordinal))));

        static bool HasDescription(ProjectBoundary boundary) => boundary.Description.Value.Length > 0;
    }

    [Fact]
    public async Task The_risks_cover_every_situation()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert, numbered as in FR-024 of feature 012
        var risks = RisksOf(project);
        var rated = risks.Where(e => e.Rating is not null).ToList();
        Assert.Equal(11, risks.Count);
        Assert.StartsWith("Because the call centre loses two people in summer", risks[0].Text.Value, StringComparison.Ordinal);
        Assert.Equal("Výpadek <b>SMS</b> brány 💧", risks[10].Text.Value);

        Assert.Multiple(
            () => AssertRisk(1, rated.DistinctBy(e => e.Rating?.Likelihood).Count() == 4 && rated.DistinctBy(e => e.Rating?.Impact).Count() == 4),
            () => AssertRisk(1, rated.DistinctBy(e => e.Rating?.Level).Count() == 3 && risks.Select(e => e.Response).OfType<RiskResponse>().Distinct().Count() == 4),
            () => AssertRisk(2, risks.Exists(HasOnlyText) && risks.Exists(HasEverything)),
            () => AssertRisk(3, rated.Exists(e => e.ImpactMh is null) && rated.Exists(e => e.ImpactMh?.Value > 0) && rated.Exists(e => e.ImpactMh?.Value == 0)),
            () => AssertRisk(3, risks.Exists(e => e.Rating is null && e.ImpactMh is not null)),
            () => AssertRisk(4, risks.DistinctBy(e => (e.WorkItemId is not null, e.BoundaryId is not null)).Count() == 4),
            () => AssertRisk(4, risks.Where(e => e.WorkItemId is not null).GroupBy(e => e.WorkItemId).Any(e => e.Count() == 2)),
            () => AssertRisk(5, risks.Exists(e => e.Text.Value.Length == ProjectRiskLimits.TextMaxLength) && risks.Exists(e => e.Text.Value.Length <= 40)),
            () => AssertRisk(6, risks.Exists(e => e.Description.Value.Length >= 900 && e.Description.Value.Split("\n\n").Length >= 4)),
            () => AssertRisk(7, risks.Exists(e => e.Text.Value.Contains("<b>SMS</b> brány 💧", StringComparison.Ordinal))));

        static bool HasOnlyText(ProjectRisk risk)
            => (risk.Rating, risk.ImpactMh, risk.Response, risk.WorkItemId, risk.BoundaryId) == default
                && risk.Description.Value.Length == 0
                && risk.ResponseNote.Value.Length == 0;

        static bool HasEverything(ProjectRisk risk)
            => risk is { Rating: not null, ImpactMh: not null, Response: not null, WorkItemId: not null, BoundaryId: not null }
                && risk.Description.Value.Length > 0
                && risk.ResponseNote.Value.Length > 0;
    }

    [Fact]
    public async Task The_risks_are_linked_to_the_entries_of_the_specification()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert: specs/012-project-risks/seed-risks.md
        var items = BreakdownOf(project).Items.ToDictionary(e => e.Id, e => e.Name.Value);
        var boundaries = BoundariesOf(project);
        var assumptions = boundaries.Where(e => e.Type == BoundaryType.Assumption).Select(e => e.Id).ToList();
        Assert.Equal(
            [
                (null, null),
                ("Payment gateway", 3),
                (null, 4),
                ("Billing system", null),
                ("Billing system", null),
                ("Clean up duplicate accounts", null),
                (null, 1),
                (null, null),
                (null, null),
                (null, null),
                (null, null),
            ],
            RisksOf(project).Select(e => (NameOf(e.WorkItemId), NumberOf(e.BoundaryId))));

        string? NameOf(Guid? itemId) => itemId is { } id ? items[id] : null;
        int? NumberOf(Guid? boundaryId) => boundaryId is { } id ? assumptions.IndexOf(id) + 1 : null;
    }

    [Fact]
    public async Task The_numbers_of_the_risks_are_those_of_the_specification()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert: specs/012-project-risks/seed-risks.md, "Expected numbers"
        Assert.Equal(
            [
                "not rated",
                "medium: 120.0, 48.0",
                "low: 25.3, 10.1",
                "high: 252.9, 177.0",
                "medium: 632.3, 31.6",
                "high: 252.9, 101.2",
                "low: 25.3, 17.7",
                "high: 0.0, 0.0",
                "not rated",
                "low: 75.9, 15.2",
                "low: 75.9, 3.8",
            ],
            RisksOf(project).Select(e => Describe(e, project.CalculateEffort().Effort?.Expected)));

        var reserve = project.CalculateRiskReserve();
        Assert.Equal((11, 2, 0), (reserve.RiskCount, reserve.NotRatedCount, reserve.WithoutImpactCount));
        Assert.NotNull(reserve.Effort);
        Assert.Equal("404.6", Shown(reserve.Effort));
    }

    [Fact]
    public async Task The_areas_total_100_percent_and_cover_the_special_cases()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert
        var areas = project.Areas.ToList();
        Assert.Equal(12, areas.Count);
        Assert.True(project.HasCompleteAreaShares);
        Assert.Contains(areas, e => e.TargetWorkloadShare.Value == 0);
        Assert.Contains(areas, e => e.Description.Value.Length == 0);
        Assert.Contains(areas, e => e.Description.Value.Split('\n').Length > 1);
        Assert.Contains(areas, e => e.Name.Value.Length >= 50);
    }

    [Fact]
    public async Task Each_area_has_its_work_items()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert
        var breakdown = BreakdownOf(project);
        Assert.Equal([11, 13, 5, 35, 28, 11, 4, 8, 8, 4, 1, 0], project.Areas.Select(e => breakdown.CountInArea(e.Id)));
        Assert.Equal(26, breakdown.Items.Count(e => e.Description.Value.Length > 0));
    }

    [Fact]
    public async Task The_work_items_cover_every_situation()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert, numbered as in FR-017
        var breakdown = BreakdownOf(project);
        var items = breakdown.Items;
        var children = items.Where(e => e.ParentWorkItemId is not null).ToLookup(e => e.ParentWorkItemId);
        var branches = items.Where(e => breakdown.IsBranch(e.Id)).ToList();
        var leaves = items.Where(e => !breakdown.IsBranch(e.Id)).ToList();
        var deepest = items.Where(e => breakdown.LevelOf(e.Id) == WorkBreakdown.MaxLevels).ToList();
        var areas = project.Areas.Select(area => items.Where(e => e.AreaId == area.Id).ToList()).ToList();
        var topLevels = areas
            .Select(area => area.Where(e => e.ParentWorkItemId is null).OrderBy(e => e.Position).ToList())
            .Where(e => e.Count > 0)
            .ToList();
        var siblings = topLevels.Concat(children.Select(e => e.ToList())).ToList();

        Assert.Multiple(
            () => AssertSituation(1, areas.Exists(e => e.Count == 0)),
            () => AssertSituation(2, areas.Exists(e => e.Count == 1)),
            () => AssertSituation(3, areas.Exists(e => e.Count > 1 && e.TrueForAll(i => i.ParentWorkItemId is null))),
            () => AssertSituation(4, deepest.Count > 0),
            () => AssertSituation(5, deepest.GroupBy(e => e.ParentWorkItemId).Any(e => e.Count() >= 2)),
            () => AssertSituation(6, branches.Exists(HasDescription)),
            () => AssertSituation(7, branches.Exists(e => !HasDescription(e))),
            () => AssertSituation(8, leaves.Exists(HasDescription)),
            () => AssertSituation(9, leaves.Exists(e => !HasDescription(e))),
            () => AssertSituation(10, branches.Exists(e => children[e.Id].Count() == 1)),
            () => AssertSituation(11, branches.Exists(e => children[e.Id].Count() >= 15)),
            () => AssertSituation(12, siblings.Exists(e => e.Exists(i => breakdown.IsBranch(i.Id)) && e.Exists(i => !breakdown.IsBranch(i.Id)))),
            () => AssertSituation(13, topLevels.Exists(e => breakdown.IsBranch(e[0].Id)) && topLevels.Exists(e => !breakdown.IsBranch(e[0].Id))),
            () => AssertSituation(14, topLevels.Exists(e => breakdown.IsBranch(e[^1].Id)) && topLevels.Exists(e => !breakdown.IsBranch(e[^1].Id))),
            () => AssertSituation(15, items.Any(e => e.Name.Value.Length == WorkItemLimits.NameMaxLength)),
            () => AssertSituation(16, deepest.Exists(e => e.Name.Value.Length >= 80)),
            () => AssertSituation(17, items.Any(e => e.Name.Value.Length <= 3)),
            () => AssertSituation(18, siblings.Exists(e => e.DistinctBy(i => i.Name.Value).Count() < e.Count)),
            () => AssertSituation(19, items.GroupBy(e => e.Name.Value).Any(e => e.DistinctBy(i => i.AreaId).Count() > 1)),
            () => AssertSituation(20, items.Any(e => e.Name.Value.Contains("Українська", StringComparison.Ordinal)
                && e.Description.Value.Contains("žluťoučký", StringComparison.Ordinal)
                && e.Description.Value.Contains("💧", StringComparison.Ordinal))),
            () => AssertSituation(21, items.Any(e => e.Name.Value.Contains("<b>", StringComparison.Ordinal)
                && e.Description.Value.Contains("<script>", StringComparison.Ordinal))),
            () => AssertSituation(22, items.Any(e => e.Description.Value.Contains("\n- ", StringComparison.Ordinal))),
            () => AssertSituation(23, items.Any(e => e.Description.Value.Length >= 1_000 && e.Description.Value.Split('\n').Length >= 20)),
            () => AssertSituation(24, items.Any(e => e.Description.Value.Contains("https://", StringComparison.Ordinal))));
    }

    [Fact]
    public async Task The_estimates_cover_every_situation()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert, in the order of FR-028 of feature 008
        var breakdown = BreakdownOf(project);
        var totals = project.Areas.Select(e => project.CalculateAreaEffort(e.Id)).Where(e => e.LeafCount > 0).ToList();
        var branches = breakdown.Items.Where(e => breakdown.IsBranch(e.Id)).ToList();
        var leaves = breakdown.LeavesOf().ToList();
        var numbers = leaves.Select(e => e.Estimate).OfType<ThreePointEstimate>()
            .Select(e => (Optimistic: e.Optimistic.Value, MostLikely: e.MostLikely.Value, Pessimistic: e.Pessimistic.Value))
            .ToList();

        Assert.Multiple(
            () => AssertEstimated("an area with all leaves", totals.Exists(e => e.EstimatedLeafCount == e.LeafCount)),
            () => AssertEstimated("an area with some leaves", totals.Exists(e => e.EstimatedLeafCount > 0 && e.EstimatedLeafCount < e.LeafCount)),
            () => AssertEstimated("an area with no leaf", totals.Exists(e => e.EstimatedLeafCount == 0)),
            () => AssertEstimated("a branch with a missing one below it", branches.Exists(e => leaves.Exists(i => i.ParentWorkItemId == e.Id && i.Estimate is null))),
            () => AssertEstimated("a branch that keeps its own", branches.Exists(e => e.Estimate is not null)),
            () => AssertEstimated("0 / 0 / 0", numbers.Contains((0, 0, 0))),
            () => AssertEstimated("three equal numbers", numbers.Exists(e => e.Optimistic > 0 && e.Optimistic == e.Pessimistic)),
            () => AssertEstimated("two decimals", numbers.Exists(e => decimal.Round(e.Optimistic, 1) != e.Optimistic)),
            () => AssertEstimated("a pessimistic number five times the most likely one", numbers.Exists(e => e.MostLikely > 0 && e.Pessimistic >= 5 * e.MostLikely)),
            () => AssertEstimated("a leaf on the last level", leaves.Exists(e => e.Estimate is not null && breakdown.LevelOf(e.Id) == WorkBreakdown.MaxLevels)));
        Assert.Equal(EstimationSettings.Default, project.EstimationSettings);
        Assert.Equal(Warranty.Default, project.Warranty);
    }

    [Fact]
    public async Task The_totals_are_those_of_the_specification()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert: specs/008-pert-estimates/seed-estimates.md, "Expected totals"
        Assert.Equal(
            [
                ("Analysis", 9, 0, "209.3: 174 to 244"),
                ("UX and UI design", 9, 2, "222.0: 190 to 254"),
                ("Architecture", 5, 0, "94.0: 72 to 116"),
                ("Backend development", 22, 2, "490.0: 406 to 574"),
                ("Frontend development", 24, 3, "486.7: 416 to 557"),
                ("Integrations", 8, 2, "229.3: 180 to 278"),
                ("Data migration", 4, 4, "nothing estimated"),
                ("Testing", 8, 0, "516.0: 421 to 611"),
                ("DevOps and infrastructure", 6, 0, "126.7: 101 to 152"),
                ("Project management", 4, 0, "155.0: 139 to 171"),
                ("Documentation, training and handover to customer care", 1, 1, "nothing estimated"),
                ("Others", 0, 0, "nothing estimated"),
            ],
            project.Areas.Select(e => Describe(e.Name.Value, project.CalculateAreaEffort(e.Id))));
        Assert.Equal((ProjectNameText, 100, 14, "2529.0: 2179 to 2879"), Describe(ProjectNameText, project.CalculateEffort()));
    }

    [Fact]
    public async Task The_summary_is_that_of_the_specification()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);
        var id = (await SeedAsync(app)).Id;

        // As an export will read it, so without the contents of the documents
        var project = await app.GetScopedService<AppDomainContext>().AllProjects()
            .AsNoTracking()
            .AsSplitQuery()
            .Include(e => e.WorkBreakdown)
            .Include(e => e.BoundaryList)
            .Include(e => e.RiskList)
            .Include(e => e.Documents)
            .Include(e => e.VariantPlan)
            .SingleAsync(e => e.Id == id, TestContext.Current.CancellationToken);

        // Act
        var summary = project.CalculateSummary();

        // Assert: FR-028 of feature 015
        Assert.All(DocumentsOf(project), e => Assert.Null(e.Content));
        Assert.Equal(
            [
                "Analysis: 112.0, 188.0, 392.0, 230.7, 209.3; 8.3 %, on-target",
                "UX and UI design: 132.0, 204.0, 384.0, 240.0, 222.0; 8.8 %, on-target",
                "Architecture: 44.0, 80.0, 200.0, 108.0, 94.0; 3.7 %, on-target",
                "Backend development: 244.0, 420.0, 1016.0, 560.0, 490.0; 19.4 %, bit-off",
                "Frontend development: 260.0, 436.0, 916.0, 537.3, 486.7; 19.2 %, on-target",
                "Integrations: 112.0, 192.0, 496.0, 266.7, 229.3; 9.1 %, on-target",
                "Data migration: no numbers",
                "Testing: 256.0, 464.0, 984.0, 568.0, 516.0; 20.4 %, far-off",
                "DevOps and infrastructure: 64.0, 108.0, 264.0, 145.3, 126.7; 5.0 %, on-target",
                "Project management: 122.3, 148.0, 216.0, 162.1, 155.0; 6.1 %, on-target",
                "Documentation, training and handover to customer care: no numbers",
                "Others: no numbers",
            ],
            summary.Areas.Select(e => e.Numbers is null
                ? $"{e.Area.Name.Value}: no numbers"
                : $"{e.Area.Name.Value}: {Describe(e.Numbers)}; {Shown(e.ActualShare)} %, {e.Status}"));
        Assert.Equal((100, 86), (summary.Total.LeafCount, summary.Total.EstimatedLeafCount));
        Assert.Equal(
            [
                "1346.3, 2240.0, 4868.0, 2818.1, 2529.0",
                "269.3, 448.0, 973.6, 563.6, 505.8",
                "1615.5, 2688.0, 5841.6, 3381.7, 3034.9",
            ],
            new[] { summary.WithoutWarranty, summary.Warranty, summary.WithWarranty }.Select(Describe));
        Assert.Equal(["2529.0: 2179 to 2879", "3034.9: 2614 to 3455"], new[] { summary.FinalWithoutWarranty, summary.FinalWithWarranty }.Select(Describe));

        Assert.Equal(
            ["NoneHappens: 0.0, 2529.0, 3034.9", "OnAverage: 404.6, 2933.6, 3439.4", "AllHappen: 1460.4, 3989.4, 4495.2"],
            summary.Risks.Cases.Select(e => $"{e.Kind}: {Shown(e.ExtraEffort)}, {Shown(e.WithoutWarranty)}, {Shown(e.WithWarranty)}"));
        Assert.Equal((3, 2, 4, 2), (
            summary.Risks.CountByLevel[RiskLevel.High],
            summary.Risks.CountByLevel[RiskLevel.Medium],
            summary.Risks.CountByLevel[RiskLevel.Low],
            summary.Risks.Reserve.NotRatedCount));
        Assert.Equal(("404.6", "16.0"), (Shown(summary.Risks.Reserve.Effort), Shown(summary.Risks.ReserveShare)));

        Assert.Equal(
            [
                "Bug fixing: 280.0, 180.0",
                "Acceptance testing with the utility: 120.0, 86.7",
                "Suspected leak: 112.0, 37.3",
                "Receive invoices: 112.0, 66.7",
                "Automated end-to-end tests: 104.0, 78.7",
                "Moving house: 96.0, 64.0",
                "Functional requirements: 80.0, 69.3",
                "Design system: 80.0, 69.3",
                "Send a reading: 80.0, 56.0",
            ],
            summary.WorkItemsThatStandOut.Select(e => $"{e.Item.Name.Value}: {Shown(e.Gap)}, {Shown(e.Expected)}"));
        Assert.Equal(["R4: 177.0", "R6: 101.2", "R2: 48.0", "R5: 31.6"], summary.RisksThatStandOut.Select(e => $"R{e.Risk.Position}: {Shown(e.Expected)}"));
        Assert.Equal(
            [
                new SummaryTodo(SummaryTodoKind.EstimateWorkItems, 14, 100),
                new SummaryTodo(SummaryTodoKind.RateRisks, 2, 11),
                new SummaryTodo(SummaryTodoKind.CheckAreasFarOff, 1),
                new SummaryTodo(SummaryTodoKind.CheckWorkItems, 9),
                new SummaryTodo(SummaryTodoKind.ConfirmAssumptions, 5),
                new SummaryTodo(SummaryTodoKind.CheckOutdatedSources, 1),
                new SummaryTodo(SummaryTodoKind.DescribeModules, 1),
            ],
            summary.Todos);
    }

    [Fact]
    public async Task The_modules_and_variants_cover_every_situation()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert, numbered as in FR-035 of feature 018
        var plan = PlanOf(project);
        var breakdown = BreakdownOf(project);
        var modules = plan.Modules;
        Assert.Equal(
            [
                ("Online payments", ModuleColor.Violet),
                ("Back office for customer care", ModuleColor.Indigo),
                ("Meter photos", ModuleColor.Blue),
                ("Bulk readings for property managers", ModuleColor.Cyan),
                ("Outage map and notices", ModuleColor.Teal),
                ("Shared access for household members", ModuleColor.Olive),
                ("Moving house", ModuleColor.Orange),
                ("Smart water meters that send their readings by radio network", ModuleColor.Brown),
            ],
            modules.Select(e => (e.Name.Value, e.Color)));
        Assert.Equal(
            ["Basic portal: 3", "Portal with payments: 1, 2, 3, 6", "Complete portal: 1, 2, 3, 4, 5, 6, 7, 8"],
            plan.Variants.Select(variant => $"{variant.Name.Value}: {string.Join(", ", modules.Where(e => variant.ModuleIds.Contains(e.Id)).Select(e => e.Position))}"));

        var areasOfModules = breakdown.Items.Where(e => e.ModuleId is not null).ToLookup(e => e.ModuleId, e => e.AreaId);
        var hasEntry = modules.ToDictionary(e => e.Id, e => project.CountEntries(e.Id) != new ModuleEntryCounts(0, 0, 0));
        Assert.Multiple(
            () => AssertVariants(1, modules.Count() >= 4 && plan.Variants.Count() == 3 && plan.Variants.Any(e => modules.All(module => e.ModuleIds.Contains(module.Id)))),
            () => AssertVariants(2, modules.Any(e => areasOfModules[e.Id].Distinct().Count() >= 3)),
            () => AssertVariants(2, modules.Any(e => e.Description.Value.Length == 0) && modules.Any(e => !hasEntry[e.Id])),
            () => AssertVariants(3, breakdown.Items.Any(e => e.ModuleId is not null && breakdown.IsBranch(e.Id))),
            () => AssertVariants(3, breakdown.Items.Where(e => e.ModuleId is not null).GroupBy(e => e.ParentWorkItemId).Any(e => e.Key is not null && e.DistinctBy(item => item.ModuleId).Count() > 1)),
            () => AssertVariants(4, RisksOf(project).Exists(e => e.ModuleId is not null) && RisksOf(project).Exists(e => breakdown.Items.Any(item => item.Id == e.WorkItemId && item.ModuleId is not null))),
            () => AssertVariants(4, BoundariesOf(project).Where(e => e.ModuleId is not null).DistinctBy(e => e.Type).Count() == BoundaryType.InOrder.Count),
            () => AssertVariants(5, modules.Any(e => e.Name.Value.Length == 60) && modules.Any(e => e.Description.Value.Contains("Dvořáková", StringComparison.Ordinal))));
    }

    [Fact]
    public async Task The_modules_have_the_entries_of_the_specification()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert: specs/018-modules-variants/seed-modules.md, "Assigned entries"
        var modules = PlanOf(project).Modules.ToDictionary(e => e.Id, e => e.Position);
        var breakdown = BreakdownOf(project);
        var items = breakdown.Items.ToDictionary(e => e.Id);
        var boundaries = BoundariesOf(project);
        Assert.Equal(
            [
                "1: Backend development > Contracts > Change of payment method",
                "1: Frontend development > Pages > Payment result",
                "1: Integrations > Payment gateway",
                "2: Architecture > SSO",
                "2: Frontend development > Back office for customer care",
                "3: Architecture > Decision: how to store meter photos",
                "3: Backend development > Meter readings > Accept a reading > Store the meter photo",
                "4: Backend development > Meter readings > Bulk import for property managers",
                "4: UX and UI design > User research > Interviews with 3 property managers",
                "5: Backend development > Notifications > E-mail templates > Planned outage",
                "5: Frontend development > Pages > Outage detail",
                "5: Frontend development > Pages > Outage map",
                "5: Integrations > Map server",
                "6: Backend development > Accounts and sign-in > Shared access for household members",
                "6: Frontend development > Pages > Household members",
                "7: Backend development > Contracts > Moving house",
                "7: Frontend development > Pages > Moving house",
            ],
            breakdown.Items.Where(e => e.ModuleId is not null).Select(e => $"{modules[e.ModuleId!.Value]}: {PathOf(e)}").Order(StringComparer.Ordinal));
        Assert.Equal(["R3: 5", "R9: 3", "R10: 4"], RisksOf(project).Where(e => e.ModuleId is not null).Select(e => $"R{e.Position}: {modules[e.ModuleId!.Value]}"));
        Assert.Equal(
            ["constraint 5: 2", "assumption 3: 1", "assumption 4: 5", "exclusion 1: 4"],
            boundaries.Where(e => e.ModuleId is not null).Select(e => $"{e.Type} {e.Position}: {modules[e.ModuleId!.Value]}"));

        // Work items, risks and boundaries with the module, their own or a followed one
        Assert.Equal(
            ["5, 1, 1", "5, 0, 1", "2, 1, 0", "2, 1, 1", "4, 1, 1", "3, 0, 0", "2, 0, 0", "0, 0, 0"],
            PlanOf(project).Modules.Select(e => project.CountEntries(e.Id)).Select(e => $"{e.WorkItems}, {e.Risks}, {e.Boundaries}"));

        string PathOf(ProjectWorkItem item)
            => $"{(item.ParentWorkItemId is { } parent ? PathOf(items[parent]) : project.Areas.Single(e => e.Id == item.AreaId).Name.Value)} > {item.Name.Value}";
    }

    [Theory]
    [InlineData("Basic portal", "79, 8", "2141.7: 1847 to 2437", "2570.1: 2216 to 2924", "280.6", "8, 2", "4, 3, 3", 11, "R4, R6, R5", "1, 2, 4, 5, 6, 7, 8")]
    [InlineData("Portal with payments", "92, 10", "2390.4: 2060 to 2721", "2868.5: 2472 to 3265", "361.1", "9, 2", "5, 4, 3", 11, "R4, R6, R2, R5", "4, 5, 7, 8")]
    [InlineData("Complete portal", "100, 14", "2529.0: 2179 to 2879", "3034.9: 2614 to 3455", "404.6", "11, 2", "5, 5, 4", 9, "R4, R6, R2, R5", "")]
    [InlineData(null, "100, 14", "2529.0: 2179 to 2879", "3034.9: 2614 to 3455", "404.6", "11, 2", "5, 5, 4", 9, "R4, R6, R2, R5", "")]
    public async Task Each_variant_has_the_numbers_of_the_specification(
        string? name,
        string leaves,
        string withoutWarranty,
        string withWarranty,
        string reserve,
        string risks,
        string boundaries,
        int workItemsThatStandOut,
        string risksThatStandOut,
        string leftOut)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);
        var project = await SeedAsync(app);
        var modules = PlanOf(project).Modules;
        var variantId = name is null ? (Guid?)null : PlanOf(project).Variants.Single(e => e.Name.Value == name).Id;

        // Act
        var summary = project.CalculateSummary(variantId);
        var export = await ProjectTestData.ClientOf(app).GetFromJsonAsync<ProjectExportModel>(
            $"/api/projects/{project.Id}/export{(variantId is null ? string.Empty : $"?variantId={variantId}")}",
            TestContext.Current.CancellationToken);

        // Assert: specs/018-modules-variants/seed-modules.md, "Expected numbers"
        Assert.NotNull(export);
        Assert.Equal((leaves, leaves), (
            $"{summary.Total.LeafCount}, {summary.Total.LeafCount - summary.Total.EstimatedLeafCount}",
            $"{export.LeafCount}, {export.LeafCount - export.EstimatedLeafCount}"));
        Assert.Equal([withoutWarranty, withWarranty], new[] { summary.FinalWithoutWarranty, summary.FinalWithWarranty }.Select(Describe));
        Assert.Equal(
            [withoutWarranty, withWarranty],
            new[] { export.Estimate?.FinalWithoutWarranty, export.Estimate?.FinalWithWarranty }.Select(e => e is not null ? Describe(new FinalNumber(e.Expected, e.Low, e.High)) : "none"));
        Assert.Equal((reserve, reserve), (Shown(summary.Risks.Reserve.Effort), Shown(export.RiskTotals.Reserve)));
        Assert.Equal((risks, risks), ($"{summary.Risks.Reserve.RiskCount}, {summary.Risks.Reserve.NotRatedCount}", $"{export.Risks.Count}, {export.RiskTotals.NotRatedCount}"));
        Assert.Equal(boundaries, string.Join(", ", export.Boundaries.GroupBy(e => e.Type).Select(e => e.Count())));
        Assert.Equal("Testing", Assert.Single(summary.Areas, e => e.Status == ShareStatus.FarOff).Area.Name.Value);
        Assert.Equal((workItemsThatStandOut, workItemsThatStandOut), (summary.WorkItemsThatStandOut.Count, export.WidestEstimates.Count));
        Assert.Equal(risksThatStandOut, string.Join(", ", summary.RisksThatStandOut.Select(e => $"R{e.Risk.Position}")));
        Assert.Equal(name, export.Variant?.Name);
        Assert.Equal(leftOut, string.Join(", ", export.LeftOutModules.Select(e => modules.Single(module => module.Name.Value == e.Name).Position)));
        Assert.Contains(new SummaryTodo(SummaryTodoKind.DescribeModules, 1), summary.Todos);
    }

    [Fact]
    public async Task The_export_has_the_content_of_the_specification()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);
        var id = (await SeedAsync(app)).Id;

        // Act
        var model = await ProjectTestData.ClientOf(app).GetFromJsonAsync<ProjectExportModel>($"/api/projects/{id}/export?documents=true", TestContext.Current.CancellationToken);

        // Assert: FR-029 of feature 017
        Assert.NotNull(model);
        Assert.Equal((100, 86, 20, 80), (model.LeafCount, model.EstimatedLeafCount, model.Warranty, model.RangeConfidence));
        Assert.Equal(["2529.0: 2179 to 2879", "3034.9: 2614 to 3455"], new[] { model.Estimate?.FinalWithoutWarranty, model.Estimate?.FinalWithWarranty }.Select(e => e is not null ? Describe(new FinalNumber(e.Expected, e.Low, e.High)) : "none"));
        Assert.Equal(("2529.0", "505.8", "3034.9"), (Shown(model.Estimate?.WithoutWarranty.Expected), Shown(model.Estimate?.Warranty.Expected), Shown(model.Estimate?.WithWarranty.Expected)));
        Assert.Equal(9, model.Areas.Count(e => e.Numbers is not null));
        Assert.Equal(
            ["Data migration", "Documentation, training and handover to customer care"],
            model.Areas.Where(e => e.Numbers is null && e.LeafCount > 0).Select(e => e.Name));
        Assert.Equal(
            [(ProjectBoundaryTypeModel.Constraint, 5), (ProjectBoundaryTypeModel.Assumption, 5), (ProjectBoundaryTypeModel.Exclusion, 4)],
            model.Boundaries.GroupBy(e => e.Type).Select(e => (e.Key, e.Count())));
        Assert.Equal((9, 4, 11), (model.WidestEstimates.Count, model.CostliestRisks.Count, model.Risks.Count));
        Assert.Equal(("404.6", 4, 2, 3, 2), (Shown(model.RiskTotals.Reserve), model.RiskTotals.LowCount, model.RiskTotals.MediumCount, model.RiskTotals.HighCount, model.RiskTotals.NotRatedCount));

        // The outdated document is known by name only
        Assert.Equal(9, model.Documents.Count);
        Assert.Equal("Requirements v1", Assert.Single(model.Documents, e => e.Content is null).Name);
    }

    [Fact]
    public async Task Line_breaks_do_not_depend_on_the_system_the_application_was_built_on()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var project = await SeedAsync(app);

        // Assert
        string[] texts =
        [
            .. DocumentsOf(project).SelectMany(e => new[] { e.ShortDescription.Value, ContentOf(e) }),
            .. project.Areas.Select(e => e.Description.Value),
            .. BreakdownOf(project).Items.Select(e => e.Description.Value),
            .. BoundariesOf(project).Select(e => e.Description.Value),
            .. RisksOf(project).SelectMany(e => new[] { e.Description.Value, e.ResponseNote.Value }),
            .. PlanOf(project).Modules.Select(e => e.Description.Value),
        ];
        Assert.All(texts, text => Assert.DoesNotContain('\r', text));
    }

    [Fact]
    public async Task A_second_run_creates_another_project_and_leaves_the_first_one_as_it_is()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);
        var first = await SeedAsync(app);
        var rename = await ProjectTestData.ClientOf(app).PutAsJsonAsync(
            $"/api/projects/{first.Id}/name",
            new { name = "Mine now", version = first.ConcurrencyToken },
            TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, rename.StatusCode);

        // Act
        var second = await SeedAsync(app);

        // Assert
        Assert.NotEqual(first.Id, second.Id);
        Assert.Equal(ProjectNameText, second.Name.Value);
        Assert.Equal(["Mine now", ProjectNameText], (await ListAsync(app)).Select(e => e.Name));

        var firstNow = await ReadStoredAsync(app, first.Id);
        Assert.Equal("Mine now", firstNow.Name.Value);
        Assert.Equal(VersionsOf(first), VersionsOf(firstNow));
        Assert.Equal(DocumentsOf(first).Select(e => (e.Id, e.ConcurrencyToken)), DocumentsOf(firstNow).Select(e => (e.Id, e.ConcurrencyToken)));
        Assert.Equal(DocumentsOf(first).Select(e => e.Name.Value), DocumentsOf(second).Select(e => e.Name.Value));
        Assert.Equal(BoundariesOf(first).Select(e => (e.Id, e.ConcurrencyToken)), BoundariesOf(firstNow).Select(e => (e.Id, e.ConcurrencyToken)));
        Assert.Equal(BoundariesOf(first).Select(e => e.Text.Value), BoundariesOf(second).Select(e => e.Text.Value));
        Assert.Equal(RisksOf(first).Select(e => (e.Id, e.ConcurrencyToken)), RisksOf(firstNow).Select(e => (e.Id, e.ConcurrencyToken)));
        Assert.Equal(RisksOf(first).Select(e => e.Text.Value), RisksOf(second).Select(e => e.Text.Value));
        Assert.Equal(PlanOf(first).Modules.Select(e => (e.Id, e.ConcurrencyToken)), PlanOf(firstNow).Modules.Select(e => (e.Id, e.ConcurrencyToken)));
        Assert.Equal(PlanOf(first).Modules.Select(e => e.Name.Value), PlanOf(second).Modules.Select(e => e.Name.Value));
        Assert.Equal(PlanOf(first).Variants.Select(e => (e.Id, e.ConcurrencyToken)), PlanOf(firstNow).Variants.Select(e => (e.Id, e.ConcurrencyToken)));
        Assert.Equal(PlanOf(first).Variants.Select(e => e.Name.Value), PlanOf(second).Variants.Select(e => e.Name.Value));
    }

    [Fact]
    public async Task The_seeded_project_can_be_changed_like_any_other()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);
        var project = await SeedAsync(app);
        var before = BreakdownOf(project);
        var branch = before.Items.First(e => before.IsBranch(e.Id));
        var otherArea = project.Areas.First(e => e.Id != branch.AreaId && before.CountInArea(e.Id) > 0);
        var itemsInOtherArea = before.CountInArea(otherArea.Id);

        // Act
        using var add = new HttpRequestMessage(HttpMethod.Post, $"/api/projects/{project.Id}/work-items")
        {
            Content = JsonContent.Create(new AddWorkItemRequest { AreaId = branch.AreaId, ParentWorkItemId = branch.Id, Name = "Added later" }),
        };
        add.Headers.Add(IdempotencyKeyHeader.Name, Guid.NewGuid().ToString());
        var added = await ProjectTestData.ClientOf(app).SendAsync(add, TestContext.Current.CancellationToken);
        var deleted = await ProjectTestData.ClientOf(app).DeleteAsync(
            $"/api/projects/{project.Id}/areas/{otherArea.Id}?version={otherArea.ConcurrencyToken}&workItemCount={itemsInOtherArea}",
            TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, added.StatusCode);
        Assert.Equal(HttpStatusCode.OK, deleted.StatusCode);
        var after = await ReadStoredAsync(app, project.Id);
        Assert.Equal(11, after.Areas.Count());
        Assert.Equal(before.Items.Count + 1 - itemsInOtherArea, BreakdownOf(after).Items.Count);
        Assert.Contains(BreakdownOf(after).Items, e => e.Name.Value == "Added later" && e.ParentWorkItemId == branch.Id);
    }

    [Fact]
    public async Task A_failure_after_the_first_inserts_leaves_nothing_behind()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        var interceptor = new DeadlockInterceptor("INSERT INTO [projects].[ProjectWorkItem]", deadlocks: int.MaxValue, letThrough: 1);
        await using var app = new ServerAppBuilder(testOutputHelper)
            .WithSession([AppRoles.User, AppRoles.Admin], me)
            .WithServices(services => services.ConfigureDbContext<AppDomainContext>(options => options.AddInterceptors(interceptor)))
            .Build();

        // Act
        var response = await PostAsync(app);

        // Assert
        Assert.True((int)response.StatusCode >= 500, $"Expected a server error, got {response.StatusCode}.");
        Assert.Equal(1, interceptor.Passed);
        Assert.True(interceptor.Thrown > 0, "No insert of work items failed.");
        Assert.Empty(await ListAsync(app));
    }

    [Fact]
    public async Task Without_the_csrf_header_creates_nothing()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = AdminAppFor(me);

        // Act
        var response = await ProjectTestData.ClientOf(app, csrf: false).PostAsync(Url, null, TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("CsrfHeaderMissing", (await ProjectTestData.ReadProblemAsync(response)).Code);
        Assert.Empty(await ListAsync(app));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static void AssertSituation(int number, bool isCovered)
        => Assert.True(isCovered, $"No work item shows situation {number} of FR-017.");

    private static void AssertDocument(int number, bool isCovered)
        => Assert.True(isCovered, $"No document shows situation {number} of FR-030.");

    private static void AssertBoundary(int number, bool isCovered)
        => Assert.True(isCovered, $"No boundary shows situation {number} of FR-009.");

    private static void AssertRisk(int number, bool isCovered)
        => Assert.True(isCovered, $"No risk shows situation {number} of FR-024.");

    private static void AssertVariants(int number, bool isCovered)
        => Assert.True(isCovered, $"No module or variant shows situation {number} of FR-035.");

    private static void AssertEstimated(string situation, bool isCovered)
        => Assert.True(isCovered, $"The estimates should cover {situation}.");

    /// <summary>
    /// Writes a total as the pages show it, so it compares with the specification.
    /// </summary>
    private static (string Name, int Leaves, int Missing, string Effort) Describe(string name, EffortTotal total)
    {
        var effort = total.Effort is null
            ? "nothing estimated"
            : string.Create(CultureInfo.InvariantCulture, $"{total.Effort.Expected:0.0}: {total.Effort.Low:0} to {total.Effort.High:0}");
        return (name, total.LeafCount, total.LeafCount - total.EstimatedLeafCount, effort);
    }

    /// <summary>
    /// Writes the five numbers of a row in the order of the table.
    /// </summary>
    private static string Describe(EffortNumbers? numbers)
        => $"{Shown(numbers?.Min)}, {Shown(numbers?.MostLikely)}, {Shown(numbers?.Max)}, {Shown(numbers?.Average)}, {Shown(numbers?.Expected)}";

    /// <summary>
    /// Writes a final number with its range.
    /// </summary>
    private static string Describe(FinalNumber? number)
        => string.Create(CultureInfo.InvariantCulture, $"{Shown(number?.Expected)}: {number?.Low:0} to {number?.High:0}");

    /// <summary>
    /// Writes the level of a risk, its impact and its expected extra effort as the specification lists them.
    /// </summary>
    private static string Describe(ProjectRisk risk, double? projectEffort)
        => risk.Rating is null ? "not rated" : $"{risk.Rating.Level}: {Shown(risk.EffortIn(projectEffort).Impact)}, {Shown(risk.EffortIn(projectEffort).Expected)}";

    /// <summary>
    /// Rounds as the pages do, half up and with a tolerance for numbers a computer cannot hold exactly.
    /// </summary>
    private static string Shown(double? effort)
        => string.Create(CultureInfo.InvariantCulture, $"{Math.Floor(((effort ?? double.NaN) * 10) + 0.5 + 1e-9) / 10:0.0}");

    private static bool HasAddress(ProjectDocumentOrigin origin) => origin.Value.Contains("https://", StringComparison.Ordinal);

    private static bool HasDescription(ProjectWorkItem item) => item.Description.Value.Length > 0;

    private static WorkBreakdown BreakdownOf(Project project)
    {
        Assert.NotNull(project.WorkBreakdown);
        return project.WorkBreakdown;
    }

    private static List<ProjectDocument> DocumentsOf(Project project)
    {
        Assert.NotNull(project.Documents);
        return [.. project.Documents];
    }

    private static List<ProjectBoundary> BoundariesOf(Project project)
    {
        Assert.NotNull(project.BoundaryList);
        return [.. project.BoundaryList.Boundaries];
    }

    private static List<ProjectRisk> RisksOf(Project project)
    {
        Assert.NotNull(project.RiskList);
        return [.. project.RiskList.Risks];
    }

    private static VariantPlan PlanOf(Project project)
    {
        Assert.NotNull(project.VariantPlan);
        return project.VariantPlan;
    }

    private static string ContentOf(ProjectDocument document)
    {
        Assert.NotNull(document.Content);
        return document.Content.Text.Value;
    }

    private static Dictionary<Guid, Guid> VersionsOf(Project project)
        => BreakdownOf(project).Items.ToDictionary(e => e.Id, e => e.ConcurrencyToken);

    private static Task<HttpResponseMessage> PostAsync(TestedApp<Program> app)
        => ProjectTestData.ClientOf(app).PostAsync(Url, null, TestContext.Current.CancellationToken);

    private static async Task<Project> SeedAsync(TestedApp<Program> app)
    {
        var response = await PostAsync(app);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        return await ReadStoredAsync(app, model.Id);
    }

    private static Task<Project> ReadStoredAsync(TestedApp<Program> app, Guid id)
        => app.GetScopedService<AppDomainContext>().AllProjects()
            .AsNoTracking()
            .AsSplitQuery()
            .Include(e => e.WorkBreakdown)
            .Include(e => e.BoundaryList)
            .Include(e => e.RiskList)
            .Include(e => e.VariantPlan)
            .Include(e => e.Documents!)
            .ThenInclude(e => e.Content)
            .SingleAsync(e => e.Id == id, TestContext.Current.CancellationToken);

    private static async Task<List<ProjectListModel>> ListAsync(TestedApp<Program> app)
        => await ProjectTestData.ClientOf(app).GetFromJsonAsync<List<ProjectListModel>>("/api/projects", TestContext.Current.CancellationToken) ?? [];

    private TestedApp<Program> AdminAppFor(Guid userId) => _data.AppFor(userId, AppRoles.User, AppRoles.Admin);
}
