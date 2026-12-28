using System.Net;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>PUT /api/projects/{projectId}/risks/{riskId}/description</c> (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DescribeProjectRiskTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets descriptions that are stored exactly as they were sent.
    /// </summary>
    public static TheoryData<string> Descriptions => ["First line\r\n\r\n  Third line \n", string.Empty, new string('d', ProjectRiskLimits.DescriptionMaxLength)];

    [Theory]
    [MemberData(nameof(Descriptions))]
    public async Task The_description_is_stored_as_sent(string description)
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectRiskModel>(await DescribeAsync(scenario, description));

        // Assert
        Assert.NotEqual(scenario["A"].ConcurrencyToken, model.Version);
        await scenario.AssertStoredAsync(model, RiskActions.Complete with { Description = description }, new TestRisk("B"), new TestRisk("C"));
    }

    [Fact]
    public async Task A_description_over_the_limit_is_refused_under_its_field()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var response = await DescribeAsync(scenario, new string('d', ProjectRiskLimits.DescriptionMaxLength + 1));

        // Assert
        await scenario.AssertRefusedAsync(response, ProjectRiskErrorCodes.DescriptionTooLong, "description");
    }

    [Fact]
    public async Task An_old_version_gets_409_and_an_unknown_risk_404()
    {
        // Arrange: the text and the description share one version
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/text", new { text = "Changed", version = scenario["A"].ConcurrencyToken })).StatusCode);

        // Act
        var old = await DescribeAsync(scenario, "Details.");
        var unknown = await scenario.SendAsync(HttpMethod.Put, $"/{Guid.NewGuid()}/description", new { description = "Details.", version = Guid.NewGuid() });

        // Assert
        await WorkItemScenario.AssertProblemAsync(old, HttpStatusCode.Conflict, ProjectRiskErrorCodes.RiskChanged);
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal("Why A", (await scenario.ReadStoredAsync(scenario["A"].Id)).Description.Value);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> DescribeAsync(RiskScenario scenario, string description)
        => scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/description", new { description, version = scenario["A"].ConcurrencyToken });
}
