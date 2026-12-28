using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>PUT /api/projects/{projectId}/risks/{riskId}/response-note</c> (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class NoteProjectRiskResponseTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets notes that are stored exactly as they were sent.
    /// </summary>
    public static TheoryData<string> Notes => ["First line\r\n\r\n  Third line \n", string.Empty, new string('n', ProjectRiskLimits.ResponseNoteMaxLength)];

    [Theory]
    [MemberData(nameof(Notes))]
    public async Task The_note_is_stored_as_sent(string note)
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var changed = await WorkItemScenario.ReadAsync<ProjectRiskModel>(await scenario.PutAsync("A", "response-note", "note", note));

        // Assert
        Assert.NotEqual(scenario["A"].ConcurrencyToken, changed.Version);
        await scenario.AssertStoredAsync(changed, RiskActions.Complete with { ResponseNote = note }, new TestRisk("B"), new TestRisk("C"));
    }

    [Fact]
    public async Task A_risk_without_a_response_can_have_a_note()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var changed = await WorkItemScenario.ReadAsync<ProjectRiskModel>(await scenario.PutAsync("B", "response-note", "note", "Ask the client"));

        // Assert
        await scenario.AssertStoredAsync(changed, RiskActions.Complete, new TestRisk("B", ResponseNote: "Ask the client"), new TestRisk("C"));
    }

    [Fact]
    public async Task A_note_over_the_limit_is_refused_under_its_field()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var response = await scenario.PutAsync("A", "response-note", "note", new string('n', ProjectRiskLimits.ResponseNoteMaxLength + 1));

        // Assert
        await scenario.AssertRefusedAsync(response, ProjectRiskErrorCodes.ResponseNoteTooLong, "responseNote");
    }

    [Fact]
    public async Task An_old_version_an_unknown_risk_and_a_missing_value_are_refused()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act & Assert
        await scenario.AssertGuardedAsync("response-note", "note", "New");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
