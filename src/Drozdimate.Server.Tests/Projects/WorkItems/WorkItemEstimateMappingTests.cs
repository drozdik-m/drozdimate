using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Infrastructure;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// The estimate as an optional value of three columns, and the check that keeps the three together.
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class WorkItemEstimateMappingTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets numbers the domain never writes: optimistic, most likely, pessimistic.
    /// </summary>
    public static TheoryData<decimal?, decimal?, decimal?> Refused => new()
    {
        { null, 2, 6 },
        { 1, 2, null },
        { 1, null, 6 },
        { 1, null, null },
        { null, null, 6 },
        { null, 2, null },
        { 6, 2, 1 },
        { 1, 0.99m, 6 },
        { 1, 6.01m, 6 },
        { -1, 2, 6 },
        { 1, 2, 1_000.01m },
    };

    [Fact]
    public async Task An_item_gets_an_estimate_then_another_one_and_then_none()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", "B"]);
        var id = scenario["A"].Id;
        Assert.Null(await ReadAsync(scenario, id));

        ThreePointEstimate?[] steps = [ProjectTestData.Estimate(1, 2, 6), ProjectTestData.Estimate(0.25m, 2.5m, 1_000), null, ProjectTestData.Estimate(0, 0, 0)];
        foreach (var estimate in steps)
        {
            // Act
            await EstimateAsync(scenario, id, estimate);

            // Assert
            Assert.Equal(estimate, await ReadAsync(scenario, id));
            Assert.Null(await ReadAsync(scenario, scenario["B"].Id));
        }
    }

    [Fact]
    public async Task Items_are_found_by_whether_they_have_an_estimate()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", "B"], arrange: project => ProjectTestData.EstimateItem(project, "A", 0, 0, 0));
        var breakdownId = (await scenario.ReadStoredAsync()).Id;

        // Act
        var estimated = await scenario.App.GetScopedService<AppDomainContext>().Set<WorkBreakdown>()
            .Where(e => e.Id == breakdownId)
            .SelectMany(e => e.Items)
            .Where(e => e.Estimate != null)
            .Select(e => e.Id)
            .ToListAsync(TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal([scenario["A"].Id], estimated);
    }

    [Theory]
    [MemberData(nameof(Refused))]
    public async Task The_database_refuses_an_incomplete_or_wrong_estimate(decimal? optimistic, decimal? mostLikely, decimal? pessimistic)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);

        // Act: past the domain, which would refuse it first
        var context = scenario.App.GetScopedService<AppDomainContext>();
        var exception = await Assert.ThrowsAsync<SqlException>(() => context.Database.ExecuteSqlAsync(
            $"UPDATE [projects].[ProjectWorkItem] SET [EstimateOptimistic] = {optimistic}, [EstimatePessimistic] = {pessimistic}, [EstimateMostLikely] = {mostLikely} WHERE [Id] = {scenario["A"].Id}",
            TestContext.Current.CancellationToken));

        // Assert
        Assert.Contains("CK_ProjectWorkItem_Estimate", exception.Message, StringComparison.Ordinal);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static async Task EstimateAsync(WorkItemScenario scenario, Guid itemId, ThreePointEstimate? estimate)
    {
        var context = scenario.App.GetScopedService<AppDomainContext>();
        var project = await context.AllProjects()
            .AsSplitQuery()
            .Include(e => e.WorkBreakdown)
            .SingleAsync(e => e.Id == scenario.Project.Id, TestContext.Current.CancellationToken);
        project.EstimateWorkItem(itemId, estimate, project.WorkBreakdown!.Items.Single(e => e.Id == itemId).EstimateConcurrencyToken);
        await context.SaveChangesAsync(TestContext.Current.CancellationToken);
    }

    private static async Task<ThreePointEstimate?> ReadAsync(WorkItemScenario scenario, Guid itemId)
        => (await scenario.ReadStoredAsync()).Items.Single(e => e.Id == itemId).Estimate;
}
