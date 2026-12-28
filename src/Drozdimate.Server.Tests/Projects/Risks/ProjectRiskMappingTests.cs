using System.Net;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// Deletes of what risks link to, risks that are not loaded, and the checks of the database (R-04 of feature 012, test matrix row "Database").
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ProjectRiskMappingTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private static readonly TestRisk[] Samples =
    [
        new(
            "Because of X, Y may happen",
            "First line\n\nThird line",
            RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Major),
            120.25m,
            RiskResponse.Reduce,
            "How",
            "A1a",
            "Runs in Azure"),
        new("Překlady 要件 🧪", Rating: RiskRating.Create(RiskLikelihood.Rare, RiskImpact.Minor), WorkItem: "A1a"),
        new("Only an impact", ImpactMh: 0, Boundary: "Runs in Azure"),
        new("Only a response", Response: RiskResponse.Accept, WorkItem: "C"),
        new("Only a note", ResponseNote: "Nobody decided yet", Boundary: "No native app"),
        new("Only a text"),
    ];

    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("A1a")]
    [InlineData("A")]
    public async Task Deleting_a_linked_work_item_or_its_parent_clears_the_links_and_keeps_the_risks(string deleted)
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var response = await scenario.SendAsync(HttpMethod.Delete, $"/{scenario[deleted].Id}");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await AssertStoredAsync(scenario, Samples.Select(e => e with { WorkItem = e.WorkItem == "A1a" ? null : e.WorkItem }));
    }

    [Fact]
    public async Task Deleting_the_area_of_a_linked_work_item_clears_the_links_and_keeps_the_risks()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var area = scenario.Project.Areas.First();

        // Act
        var response = await ProjectTestData.ClientOf(scenario.App).DeleteAsync(
            $"/api/projects/{scenario.Project.Id}/areas/{area.Id}?version={area.ConcurrencyToken}&workItemCount=4", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await AssertStoredAsync(scenario, Samples.Select(e => e with { WorkItem = e.WorkItem == "A1a" ? null : e.WorkItem }));
    }

    [Fact]
    public async Task Deleting_a_linked_boundary_clears_the_links_and_keeps_the_risks()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var boundary = scenario.Project.BoundaryList?.Boundaries.Single(e => e.Text.Value == "Runs in Azure");
        using var request = new HttpRequestMessage(HttpMethod.Delete, $"/api/projects/{scenario.Project.Id}/boundaries/{boundary?.Id}");
        request.Headers.Add(Server.Idempotency.IdempotencyKeyHeader.Name, Guid.NewGuid().ToString());

        // Act
        var response = await ProjectTestData.ClientOf(scenario.App).SendAsync(request, TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await AssertStoredAsync(scenario, Samples.Select(e => e with { Boundary = e.Boundary == "Runs in Azure" ? null : e.Boundary }));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Deleting_a_project_deletes_its_linked_risks(bool directly)
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var ids = RisksOf(scenario.Project).Select(e => e.Id).ToList();
        Assert.Equal(Samples.Length, await ProjectTestData.CountRisksAsync(scenario.App, ids));

        // Act: through the API, and with one SQL statement, which relies on the cascade of the database alone
        if (directly)
        {
            await ProjectTestData.DeleteWithOneStatementAsync(scenario.App.GetScopedService<AppDomainContext>(), scenario.Project.Id);
        }
        else
        {
            var response = await ProjectTestData.ClientOf(scenario.App).DeleteAsync($"/api/projects/{scenario.Project.Id}", TestContext.Current.CancellationToken);
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        }

        // Assert
        Assert.Null(await ProjectTestData.FindProjectAsync(scenario.App, scenario.Project.Id));
        Assert.Equal(0, await ProjectTestData.CountRisksAsync(scenario.App, ids));
    }

    [Fact]
    public async Task Every_value_is_read_as_it_was_stored()
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var stored = await ProjectTestData.FindProjectWithRisksAsync(scenario.App, scenario.Project.Id);

        // Assert
        Assert.NotNull(stored?.RiskList);
        Assert.Equal(scenario.Project.RiskList?.ConcurrencyToken, stored.RiskList.ConcurrencyToken);
        Assert.Equal(RisksOf(scenario.Project).Select(e => (e.Id, e.Position, e.ConcurrencyToken)), RisksOf(stored).Select(e => (e.Id, e.Position, e.ConcurrencyToken)));
        await AssertStoredAsync(scenario, Samples);
    }

    [Fact]
    public async Task Without_an_include_the_list_is_null_and_a_save_keeps_it()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var context = scenario.App.GetScopedService<AppDomainContext>();
        var loaded = await context.AllProjects().AsSplitQuery().SingleAsync(e => e.Id == scenario.Project.Id, TestContext.Current.CancellationToken);

        // Act
        loaded.Rename(ProjectName.CreateOrThrow("Garden 2027"), loaded.ConcurrencyToken);
        await context.SaveChangesAsync(TestContext.Current.CancellationToken);

        // Assert
        Assert.Null(loaded.RiskList);
        await AssertStoredAsync(scenario, Samples);
    }

    [Theory]
    [InlineData("Position", "0", "CK_ProjectRisk_Position")]
    [InlineData("Text", "", "CK_ProjectRisk_Text")]
    [InlineData("Likelihood", null, "CK_ProjectRisk_Rating")]
    [InlineData("Impact", null, "CK_ProjectRisk_Rating")]
    [InlineData("Likelihood", "certain", "CK_ProjectRisk_Likelihood")]
    [InlineData("Impact", "huge", "CK_ProjectRisk_Impact")]
    [InlineData("Response", "ignore", "CK_ProjectRisk_Response")]
    [InlineData("ImpactMh", "-0.01", "CK_ProjectRisk_ImpactMh")]
    [InlineData("ImpactMh", "10000.01", "CK_ProjectRisk_ImpactMh")]
    public async Task The_database_refuses_a_wrong_value(string column, string? value, string constraint)
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var id = RisksOf(scenario.Project)[0].Id;

        // Act: past the domain, which would refuse it first
        var exception = await Assert.ThrowsAsync<SqlException>(() => UpdateAsync(scenario, id, column, value));

        // Assert
        Assert.Contains($"\"{constraint}\"", exception.Message, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("Description", "CK_ProjectRisk_Description")]
    [InlineData("ResponseNote", "CK_ProjectRisk_ResponseNote")]
    public async Task The_database_takes_a_long_text_of_the_maximum_length_and_refuses_a_longer_one(string column, string constraint)
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var id = RisksOf(scenario.Project)[0].Id;

        // Act
        var stored = await UpdateAsync(scenario, id, column, new string('d', RiskDescription.ValueMaxLength));
        var exception = await Assert.ThrowsAsync<SqlException>(() => UpdateAsync(scenario, id, column, new string('d', RiskDescription.ValueMaxLength + 1)));

        // Assert
        Assert.Equal(1, stored);
        Assert.Contains($"\"{constraint}\"", exception.Message, StringComparison.Ordinal);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<int> UpdateAsync(WorkItemScenario scenario, Guid riskId, string column, string? value)
        => scenario.App.GetScopedService<AppDomainContext>().Database.ExecuteSqlAsync(
            $"""
            UPDATE [projects].[ProjectRisk]
            SET [Position] = IIF({column} = N'Position', TRY_CAST({value} AS INT), [Position]),
                [Text] = IIF({column} = N'Text', {value}, [Text]),
                [Description] = IIF({column} = N'Description', {value}, [Description]),
                [Likelihood] = IIF({column} = N'Likelihood', {value}, [Likelihood]),
                [Impact] = IIF({column} = N'Impact', {value}, [Impact]),
                [ImpactMh] = IIF({column} = N'ImpactMh', TRY_CAST({value} AS DECIMAL(7, 2)), [ImpactMh]),
                [Response] = IIF({column} = N'Response', {value}, [Response]),
                [ResponseNote] = IIF({column} = N'ResponseNote', {value}, [ResponseNote])
            WHERE [Id] = {riskId}
            """,
            TestContext.Current.CancellationToken);

    private static List<ProjectRisk> RisksOf(Project project)
    {
        Assert.NotNull(project.RiskList);
        return [.. project.RiskList.Risks];
    }

    // Reads the risks in a new context, with their links turned back into names
    private static async Task AssertStoredAsync(WorkItemScenario scenario, IEnumerable<TestRisk> expected)
    {
        var stored = await ProjectTestData.FindProjectWithRisksAsync(scenario.App, scenario.Project.Id);
        Assert.NotNull(stored);
        Assert.Equal(
            expected,
            RisksOf(stored).Select(e => new TestRisk(
                e.Text.Value,
                e.Description.Value,
                e.Rating,
                e.ImpactMh?.Value,
                e.Response,
                e.ResponseNote.Value,
                scenario.Project.WorkBreakdown?.Items.SingleOrDefault(item => item.Id == e.WorkItemId)?.Name.Value,
                scenario.Project.BoundaryList?.Boundaries.SingleOrDefault(boundary => boundary.Id == e.BoundaryId)?.Text.Value)));
    }

    private Task<WorkItemScenario> CreateAsync() => WorkItemScenario.CreateAsync(_data, ["A", " A1", "  A1a", "B"], ["C"], project =>
    {
        ProjectTestData.AddBoundaries(project, Guid.Empty, new TestBoundary(BoundaryType.Constraint, "Runs in Azure"), new TestBoundary(BoundaryType.Exclusion, "No native app"));
        ProjectTestData.AddRisks(project, Samples);
    });
}
