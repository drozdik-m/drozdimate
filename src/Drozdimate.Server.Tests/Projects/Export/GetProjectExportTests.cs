using System.Net;
using System.Text.Json;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Business.Api.Projects.Export;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;
using Microsoft.Extensions.Time.Testing;

namespace Drozdimate.Server.Tests.Projects.Export;

/// <summary>
/// <c>GET /api/projects/{id}/export</c> (contracts/http-api.md of feature 017).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class GetProjectExportTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private static readonly DateTimeOffset Now = new(2026, 12, 30, 10, 15, 0, TimeSpan.Zero);

    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_answer_has_the_project_its_totals_and_the_time_of_the_server()
    {
        // Arrange: 100 MH without a range, a warranty of 20 % and a risk of 40 % that costs 50 MH
        var (app, project) = await StoreAsync(FillGarden);
        await using var disposing = app;

        // Act
        var model = await ReadAsync(app, project);

        // Assert
        Assert.Equal((Now, "Garden", 20, 80), (model.ExportedAt, model.Name, model.Warranty, model.RangeConfidence));
        Assert.Equal((3, 2, 100, true), (model.LeafCount, model.EstimatedLeafCount, model.AreaShareTotal, model.HasCompleteAreaShares));

        Assert.NotNull(model.Estimate);
        AssertFinal(100, model.Estimate.FinalWithoutWarranty);
        AssertFinal(120, model.Estimate.FinalWithWarranty);
        AssertNumbers((100, 100, 100, 100), model.Estimate.WithoutWarranty);
        AssertNumbers((20, 20, 20, 20), model.Estimate.Warranty);
        AssertNumbers((120, 120, 120, 120), model.Estimate.WithWarranty);

        Assert.NotNull(model.RiskRange);
        AssertCase((0, 100, 120), model.RiskRange.NoneHappens);
        AssertCase((20, 120, 140), model.RiskRange.OnAverage);
        AssertCase((50, 150, 170), model.RiskRange.AllHappen);
    }

    [Fact]
    public async Task Areas_and_work_items_come_in_their_order_with_their_sums()
    {
        // Arrange
        var (app, project) = await StoreAsync(FillGarden);
        await using var disposing = app;

        // Act
        var model = await ReadAsync(app, project);

        // Assert
        Assert.Equal(project.Areas.Select(e => e.Id), model.Areas.Select(e => e.Id));
        Assert.Equal([("Design", 60, 2, 1, "far-off"), ("Build", 40, 1, 1, "far-off")], model.Areas.Select(e => (e.Name, e.TargetShare, e.LeafCount, e.EstimatedLeafCount, NameOf(e.Status))));
        Assert.Equal([20, 80], model.Areas.Select(e => e.ActualShare ?? -1), (a, b) => Math.Abs(a - b) < 1e-9);
        AssertNumbers((20, 20, 20, 20), model.Areas[0].Numbers);

        Assert.Equal(
            [("Plan", 1, true, 2, 1), ("Draw", 2, false, 1, 1), ("Ask", 2, false, 1, 0), ("Plant", 1, false, 1, 1)],
            model.WorkItems.Select(e => (e.Name, e.Level, e.IsBranch, e.LeafCount, e.EstimatedLeafCount)));
        var (plan, draw, ask) = (model.WorkItems[0], model.WorkItems[1], model.WorkItems[2]);
        Assert.Equal((model.Areas[0].Id, null, plan.Id), (plan.AreaId, plan.ParentWorkItemId, draw.ParentWorkItemId));
        Assert.Equal(("By hand.\n\nIn color.", string.Empty), (draw.Description, ask.Description));
        AssertNumbers((20, 20, 20, 20), plan.Numbers);
        Assert.Null(ask.Numbers);
        Assert.Empty(model.WidestEstimates);
    }

    [Fact]
    public async Task Risks_and_boundaries_come_with_their_links()
    {
        // Arrange
        var (app, project) = await StoreAsync(FillGarden);
        await using var disposing = app;

        // Act
        var model = await ReadAsync(app, project);

        // Assert
        Assert.Equal(["Frost", "Someone may leave"], model.Risks.Select(e => e.Text));
        var (frost, open) = (model.Risks[0], model.Risks[1]);
        Assert.Equal((RiskLikelihoodModel.Possible, RiskImpactModel.Major, RiskLevelModel.High), (frost.Rating?.Likelihood, frost.Rating?.Impact, frost.Level));
        Assert.Equal((50, true, 20), (frost.Impact, frost.IsImpactEntered, frost.Expected));
        Assert.Equal(("In May too.", RiskResponseModel.Reduce, "Cover the beds."), (frost.Description, frost.Response, frost.ResponseNote));
        Assert.Equal((model.WorkItems[3].Id, model.Boundaries.Single(e => e.Text == "No winter").Id), (frost.WorkItemId, frost.BoundaryId));
        Assert.Equal((null, null, null, false, null), (open.Rating, open.Level, open.Impact, open.IsImpactEntered, open.Expected));
        Assert.Equal((null, null, null), (open.Response, open.WorkItemId, open.BoundaryId));

        var totals = model.RiskTotals;
        Assert.Equal((20, 20), (totals.Reserve, totals.ReserveShare));
        Assert.Equal((0, 0, 1, 1, 0), (totals.LowCount, totals.MediumCount, totals.HighCount, totals.NotRatedCount, totals.WithoutImpactCount));
        Assert.Equal((frost.Id, 20), (Assert.Single(model.CostliestRisks).RiskId, model.CostliestRisks[0].ShareOfProject));

        Assert.Equal(
            [
                (ProjectBoundaryTypeModel.Constraint, "Runs in Azure", "Agreed in March.", "Old brief"),
                (ProjectBoundaryTypeModel.Assumption, "No winter", string.Empty, null),
            ],
            model.Boundaries.Select(e => (e.Type, e.Text, e.Description, model.Documents.SingleOrDefault(d => d.Id == e.SourceDocumentId)?.Name)));
        Assert.Equal(
            [
                (SummaryTodoKindModel.EstimateWorkItems, 1, 3),
                (SummaryTodoKindModel.RateRisks, 1, 2),
                (SummaryTodoKindModel.CheckAreasFarOff, 2, null),
                (SummaryTodoKindModel.ConfirmAssumptions, 1, null),
                (SummaryTodoKindModel.CheckOutdatedSources, 1, null),
                (SummaryTodoKindModel.AddExclusions, 0, (int?)null),
            ],
            model.Todos.Select(e => (e.Kind, e.Count, e.OutOf)));
    }

    [Fact]
    public async Task Work_items_that_stand_out_come_with_their_gap()
    {
        // Arrange
        var (app, project) = await StoreAsync((project, _) =>
        {
            project.SetUpAreas([Area("Build", 100)]);
            AddItem(project, "Build", "Wide");
            ProjectTestData.EstimateItem(project, "Wide", 10, 10, 70);
        });
        await using var disposing = app;

        // Act
        var model = await ReadAsync(app, project);

        // Assert: an expected effort of 20 MH
        var widest = Assert.Single(model.WidestEstimates);
        Assert.Equal(model.WorkItems[0].Id, widest.WorkItemId);
        Assert.Equal((60, 300), (widest.Gap, Math.Round(widest.ShareOfProject, 6)));
    }

    [Theory]
    [InlineData("", false)]
    [InlineData("?documents=false", false)]
    [InlineData("?documents=true", true)]
    public async Task Contents_come_only_when_asked_for_and_never_for_an_outdated_document(string query, bool hasContents)
    {
        // Arrange
        var (app, project) = await StoreAsync(FillGarden);
        await using var disposing = app;

        // Act
        var model = await ReadAsync(app, project, query);

        // Assert: the outdated one is there by name, because a boundary comes from it
        Assert.Equal(
            [("Brief", ProjectDocumentStateModel.Current), ("Old brief", ProjectDocumentStateModel.Outdated), ("Empty", ProjectDocumentStateModel.Current)],
            model.Documents.Select(e => (e.Name, e.State)));
        Assert.Equal(hasContents ? ["# Brief\n\nThe text of Brief.", null, string.Empty] : [null, null, null], model.Documents.Select(e => e.Content));
        var brief = model.Documents[0];
        Assert.Equal(("About *Brief*", "https://example.com/Brief", ProjectTestData.DocumentsAddedAt), (brief.ShortDescription, brief.Origin, brief.LastChangedAt));
    }

    [Fact]
    public async Task An_unreadable_choice_of_documents_gets_400()
    {
        // Arrange
        var (app, project) = await StoreAsync(FillGarden);
        await using var disposing = app;

        // Act
        var response = await GetAsync(app, project, "?documents=some");

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task An_empty_project_answers_with_empty_lists()
    {
        // Arrange
        var (app, project) = await StoreAsync((_, _) => { });
        await using var disposing = app;

        // Act
        var model = await ReadAsync(app, project, "?documents=true");

        // Assert
        Assert.Equal((0, 0, 0, false), (model.LeafCount, model.EstimatedLeafCount, model.AreaShareTotal, model.HasCompleteAreaShares));
        Assert.Equal((null, null), (model.Estimate, model.RiskRange));
        Assert.Empty(model.Areas);
        Assert.Empty(model.WorkItems);
        Assert.Empty(model.Risks);
        Assert.Empty(model.Boundaries);
        Assert.Empty(model.Documents);
        Assert.Equal((null, null, 0), (model.RiskTotals.Reserve, model.RiskTotals.ReserveShare, model.RiskTotals.NotRatedCount));
        Assert.Equal([SummaryTodoKindModel.CompleteShares, SummaryTodoKindModel.AddRisks, SummaryTodoKindModel.AddExclusions], model.Todos.Select(e => e.Kind));
    }

    [Fact]
    public async Task Without_an_estimate_there_are_no_totals_and_a_rated_risk_has_no_effort()
    {
        // Arrange
        var (app, project) = await StoreAsync((project, _) =>
        {
            project.SetUpAreas([Area("Build", 100)]);
            AddItem(project, "Build", "Open");
            ProjectTestData.AddRisks(project, new TestRisk("Frost", Rating: RiskRating.Create(RiskLikelihood.Rare, RiskImpact.Severe)));
        });
        await using var disposing = app;

        // Act
        var model = await ReadAsync(app, project);

        // Assert
        Assert.Equal((null, null), (model.Estimate, model.RiskRange));
        Assert.Equal((null, null, null), (model.Areas[0].Numbers, model.Areas[0].ActualShare, model.Areas[0].Status));
        Assert.Equal((RiskLevelModel.Medium, null, null), (model.Risks[0].Level, model.Risks[0].Impact, model.Risks[0].Expected));
        Assert.Equal((null, 1), (model.RiskTotals.Reserve, model.RiskTotals.WithoutImpactCount));
    }

    [Fact]
    public async Task A_change_stored_just_before_is_included()
    {
        // Arrange
        var (app, project) = await StoreAsync(FillGarden);
        await using var disposing = app;
        var item = ItemOf(project, "Draw");
        using var rename = new HttpRequestMessage(HttpMethod.Put, $"/api/projects/{project.Id}/work-items/{item.Id}/name")
        {
            Content = System.Net.Http.Json.JsonContent.Create(new { name = "Sketch", version = item.ConcurrencyToken }),
        };
        rename.Headers.Add(Drozdimate.Server.Idempotency.IdempotencyKeyHeader.Name, Guid.NewGuid().ToString());
        Assert.Equal(HttpStatusCode.OK, (await ProjectTestData.ClientOf(app).SendAsync(rename, TestContext.Current.CancellationToken)).StatusCode);

        // Act
        var model = await ReadAsync(app, project);

        // Assert
        Assert.Equal(["Plan", "Sketch", "Ask", "Plant"], model.WorkItems.Select(e => e.Name));
    }

    [Theory]
    [InlineData("Basic user", 3, 32.0, 27, 37, 38.4, 33, 44, 5.3, "Profile picture,Single sign-on")]
    [InlineData("Full user management", 5, 56.0, 49, 63, 67.2, 59, 76, 10.2, "Single sign-on")]
    [InlineData(null, 6, 78.0, 67, 89, 93.6, 81, 106, 11.1, "")]
    public async Task The_numbers_are_those_of_the_variant(
        string? variant,
        int leafCount,
        double expected,
        double low,
        double high,
        double withWarranty,
        double lowWithWarranty,
        double highWithWarranty,
        double reserve,
        string leftOut)
    {
        // Arrange
        var (app, project) = await StoreAsync(FillUserAccounts);
        await using var disposing = app;

        // Act
        var model = await ReadAsync(app, project, QueryOf(project, variant));

        // Assert: FR-033 of feature 018
        Assert.Equal((leafCount, leafCount), (model.LeafCount, model.EstimatedLeafCount));
        Assert.NotNull(model.Estimate);
        Assert.Equal((expected, low, high), Shown(model.Estimate.FinalWithoutWarranty));
        Assert.Equal((withWarranty, lowWithWarranty, highWithWarranty), Shown(model.Estimate.FinalWithWarranty));
        Assert.Equal(reserve, Math.Round(model.RiskTotals.Reserve ?? 0, 1));
        Assert.Equal(variant, model.Variant?.Name);
        Assert.Equal(leftOut, string.Join(',', model.LeftOutModules.Select(e => e.Name)));
    }

    [Fact]
    public async Task A_variant_has_only_its_entries_and_no_link_to_one_outside()
    {
        // Arrange: the branch "Design" has no module, but its only item has one. A risk that is linked to the branch keeps counting without it
        var (app, project) = await StoreAsync((project, me) =>
        {
            FillUserAccounts(project, me);
            AddItem(project, "Build", "Design");
            AddItem(project, "Build", "Photo frames", "Design");
            ProjectTestData.Assign(project, "Profile picture", "Photo frames");
            ProjectTestData.AddRisks(project, new TestRisk("Linked to a branch", WorkItem: "Design"));
        });
        await using var disposing = app;

        // Act
        var model = await ReadAsync(app, project, QueryOf(project, "Basic user"));

        // Assert
        Assert.Equal(["User accounts", "Database tables", "Login page", "Logout"], model.WorkItems.Select(e => e.Name));
        Assert.Equal(["R1", "R3", "Linked outside", "Linked to a branch"], model.Risks.Select(e => e.Text));
        Assert.Equal((model.WorkItems[2].Id, null), (model.Risks[1].WorkItemId, model.Risks[1].BoundaryId));
        Assert.Equal((null, null), (model.Risks[2].BoundaryId, model.Risks[3].WorkItemId));
        Assert.Equal(["No app"], model.Boundaries.Select(e => e.Text));
        Assert.Equal([("Profile picture", "Uploading a photo."), ("Single sign-on", string.Empty)], model.LeftOutModules.Select(e => (e.Name, e.Description)));
    }

    [Fact]
    public async Task Nothing_of_a_left_out_module_is_in_the_answer_but_the_module()
    {
        // Arrange
        var (app, project) = await StoreAsync(FillUserAccounts);
        await using var disposing = app;

        // Act
        var response = await GetAsync(app, project, QueryOf(project, "Basic user"));

        // Assert: neither a name nor an id
        var json = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.Contains("Login page", json, StringComparison.Ordinal);
        string[] outside = ["Upload and crop", "Image storage", "R2", "No video"];
        Assert.All(outside, e => Assert.DoesNotContain(e, json, StringComparison.Ordinal));
        Assert.All(
            [ItemOf(project, "Profile picture").Id, ItemOf(project, "Single sign-on").Id, BoundaryOf(project, "No video").Id],
            e => Assert.DoesNotContain(e.ToString(), json, StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task All_work_has_every_entry_with_its_links_in_a_project_with_variants()
    {
        // Arrange
        var (app, project) = await StoreAsync(FillUserAccounts);
        await using var disposing = app;

        // Act
        var model = await ReadAsync(app, project);

        // Assert
        Assert.Null(model.Variant);
        Assert.Empty(model.LeftOutModules);
        Assert.Equal((8, 4, 2), (model.WorkItems.Count, model.Risks.Count, model.Boundaries.Count));
        Assert.Equal((ItemOf(project, "Login page").Id, BoundaryOf(project, "No video").Id), (model.Risks[2].WorkItemId, model.Risks[3].BoundaryId));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task An_unknown_variant_gets_400(bool isOfAnotherProject)
    {
        // Arrange
        var (app, project) = await StoreAsync(FillUserAccounts);
        await using var disposing = app;
        var (otherApp, other) = await StoreAsync(FillUserAccounts);
        await using var disposingOther = otherApp;
        var id = isOfAnotherProject ? VariantOf(other, "Basic user").Id : Guid.NewGuid();

        // Act
        var response = await GetAsync(app, project, $"?variantId={id}");

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ExportVariantNotFound);
    }

    [Fact]
    public async Task Names_of_enumerations_are_in_kebab_case()
    {
        // Arrange
        var (app, project) = await StoreAsync(FillGarden);
        await using var disposing = app;

        // Act
        var response = await GetAsync(app, project, string.Empty);

        // Assert
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        Assert.Equal("far-off", json.RootElement.GetProperty("areas")[0].GetProperty("status").GetString());
        Assert.Equal("high", json.RootElement.GetProperty("risks")[0].GetProperty("level").GetString());
        Assert.Equal("estimate-work-items", json.RootElement.GetProperty("todos")[0].GetProperty("kind").GetString());
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    /// <summary>
    /// Fills a project with a bit of everything: "Plan" with "Draw" (20 MH) and "Ask" (not estimated), "Plant" (80 MH), documents, boundaries and risks.
    /// </summary>
    private static void FillGarden(Project project, Guid me)
    {
        project.SetUpAreas([Area("Design", 60), Area("Build", 40)]);
        AddItem(project, "Design", "Plan");
        AddItem(project, "Design", "Draw", "Plan");
        AddItem(project, "Design", "Ask", "Plan");
        AddItem(project, "Build", "Plant");
        ProjectTestData.EstimateItem(project, "Draw", 20, 20, 20);
        ProjectTestData.EstimateItem(project, "Plant", 80, 80, 80);
        project.DescribeWorkItem(ItemOf(project, "Draw").Id, WorkItemDescription.CreateOrThrow("By hand.\n\nIn color."), ItemOf(project, "Draw").ConcurrencyToken);

        project.AddDocument(ProjectTestData.DocumentDefinition("Brief"), me, ProjectTestData.DocumentsAddedAt);
        var old = project.AddDocument(ProjectTestData.DocumentDefinition("Old brief"), me, ProjectTestData.DocumentsAddedAt);
        project.MarkDocument(old.Id, ProjectDocumentState.Outdated, me, ProjectTestData.DocumentsAddedAt);
        project.AddDocument(
            new ProjectDocumentDefinition(
                ProjectDocumentName.CreateOrThrow("Empty"),
                ProjectDocumentShortDescription.CreateOrThrow(string.Empty),
                ProjectDocumentOrigin.CreateOrThrow(string.Empty),
                ProjectDocumentText.CreateOrThrow(string.Empty)),
            me,
            ProjectTestData.DocumentsAddedAt);

        ProjectTestData.AddBoundaries(
            project,
            me,
            new TestBoundary(BoundaryType.Assumption, "No winter"),
            new TestBoundary(BoundaryType.Constraint, "Runs in Azure", "Agreed in March.", "Old brief"));
        ProjectTestData.AddRisks(
            project,
            new TestRisk("Frost", "In May too.", RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Major), 50, RiskResponse.Reduce, "Cover the beds.", "Plant", "No winter"),
            new TestRisk("Someone may leave"));
    }

    /// <summary>
    /// Fills a project with the content of FR-033 of feature 018, two boundaries, and a risk without a rating that has no module but is linked to a boundary of "Profile picture".
    /// </summary>
    private static void FillUserAccounts(Project project, Guid me)
    {
        project.SetUpAreas([Area("Build", 100)]);
        AddItem(project, "Build", "User accounts");
        foreach (var name in new[] { "Database tables", "Login page", "Logout", "Profile picture", "Single sign-on" })
        {
            AddItem(project, "Build", name, "User accounts");
        }

        // The estimate of a branch comes from the time before it had children
        ProjectTestData.EstimateItem(project, "Profile picture", 20, 30, 40);
        AddItem(project, "Build", "Upload and crop", "Profile picture");
        AddItem(project, "Build", "Image storage", "Profile picture");
        ProjectTestData.EstimateItem(project, "Database tables", 8, 12, 16);
        ProjectTestData.EstimateItem(project, "Login page", 10, 16, 28);
        ProjectTestData.EstimateItem(project, "Logout", 2, 3, 4);
        ProjectTestData.EstimateItem(project, "Upload and crop", 10, 14, 24);
        ProjectTestData.EstimateItem(project, "Image storage", 6, 8, 16);
        ProjectTestData.EstimateItem(project, "Single sign-on", 12, 20, 40);

        ProjectTestData.AddBoundaries(project, me, new TestBoundary(BoundaryType.Exclusion, "No app"), new TestBoundary(BoundaryType.Exclusion, "No video"));
        ProjectTestData.AddRisks(
            project,
            new TestRisk("R1", Rating: RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Major)),
            new TestRisk("R2", Rating: RiskRating.Create(RiskLikelihood.Unlikely, RiskImpact.Moderate), ImpactMh: 20),
            new TestRisk("R3", Rating: RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Minor), ImpactMh: 10, WorkItem: "Login page"),
            new TestRisk("Linked outside", Boundary: "No video"));

        ProjectTestData.AddModules(project, "Sign-in", "Profile picture", "Single sign-on");
        var picture = ProjectTestData.ModuleOf(project, "Profile picture");
        project.DescribeModule(picture.Id, ModuleDescription.CreateOrThrow("Uploading a photo."), picture.ConcurrencyToken);
        ProjectTestData.Assign(project, "Sign-in", "Login page", "Logout");
        ProjectTestData.Assign(project, "Profile picture", "Profile picture", "R2", "No video");
        ProjectTestData.Assign(project, "Single sign-on", "Single sign-on");
        ProjectTestData.AddVariant(project, "Basic user", "Sign-in");
        ProjectTestData.AddVariant(project, "Full user management", "Sign-in", "Profile picture");
    }

    private static ProjectVariant VariantOf(Project project, string name)
        => project.VariantPlan?.Variants.Single(e => e.Name.Value == name) ?? throw new InvalidOperationException("Not loaded.");

    private static ProjectBoundary BoundaryOf(Project project, string text)
        => project.BoundaryList?.Boundaries.Single(e => e.Text.Value == text) ?? throw new InvalidOperationException("Not loaded.");

    private static string QueryOf(Project project, string? variant) => variant is not null ? $"?variantId={VariantOf(project, variant).Id}" : string.Empty;

    /// <summary>
    /// Rounds a final number as the pages do: the expected effort to one decimal place, the range to whole hours.
    /// </summary>
    private static (double Expected, double Low, double High) Shown(FinalNumberModel number)
        => (Math.Round(number.Expected, 1), Math.Round(number.Low), Math.Round(number.High));

    private static ProjectAreaDefinition Area(string name, int share)
        => new(ProjectAreaName.CreateOrThrow(name), ProjectAreaDescription.Empty, WorkloadShare.CreateOrThrow(share));

    private static void AddItem(Project project, string area, string name, string? parent = null)
        => project.AddWorkItem(project.Areas.Single(e => e.Name.Value == area).Id, parent is not null ? ItemOf(project, parent).Id : null, WorkItemName.CreateOrThrow(name));

    private static ProjectWorkItem ItemOf(Project project, string name)
        => project.WorkBreakdown?.Items.Single(e => e.Name.Value == name) ?? throw new InvalidOperationException("Not loaded.");

    private static string? NameOf(ShareStatusModel? status) => status is not null ? JsonSerializer.Serialize(status.Value).Trim('"') : null;

    private static void AssertNumbers((double Min, double MostLikely, double Max, double Expected) expected, EffortNumbersModel? actual)
    {
        Assert.NotNull(actual);
        Assert.Equal(expected, (Rounded(actual.Min), Rounded(actual.MostLikely), Rounded(actual.Max), Rounded(actual.Expected)));
    }

    private static void AssertFinal(double expected, FinalNumberModel actual)
        => Assert.Equal((expected, expected, expected), (Rounded(actual.Expected), Rounded(actual.Low), Rounded(actual.High)));

    private static void AssertCase((double ExtraEffort, double WithoutWarranty, double WithWarranty) expected, RiskCaseModel actual)
        => Assert.Equal(expected, (Rounded(actual.ExtraEffort), Rounded(actual.WithoutWarranty), Rounded(actual.WithWarranty)));

    private static double Rounded(double value) => Math.Round(value, 6);

    private static Task<HttpResponseMessage> GetAsync(TestedApp<Program> app, Project project, string query)
        => ProjectTestData.ClientOf(app).GetAsync(new Uri($"/api/projects/{project.Id}/export{query}", UriKind.Relative), TestContext.Current.CancellationToken);

    private static async Task<ProjectExportModel> ReadAsync(TestedApp<Program> app, Project project, string query = "")
        => await WorkItemScenario.ReadAsync<ProjectExportModel>(await GetAsync(app, project, query));

    private async Task<(TestedApp<Program> App, Project Project)> StoreAsync(Action<Project, Guid> fill)
    {
        var me = await _data.CreateUserAsync();
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), me);
        fill(project, me);
        var app = _data.AppFor(me, new FakeTimeProvider(Now));
        await ProjectTestData.StoreAsync(app, project);
        return (app, project);
    }
}
