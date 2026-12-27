using System.Net;
using Drozdimate.Business.Api.Idempotency;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Documents;

/// <summary>
/// <c>Idempotency-Key</c> of adding a document (contracts/http-api.md of feature 009, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ProjectDocumentIdempotencyTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task A_repeat_gets_the_first_answer_and_adds_nothing()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");
        var key = Guid.NewGuid().ToString();
        var first = await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("New", content: "Text"), key);
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        scenario.Time.Advance(TimeSpan.FromMinutes(1));

        // Act
        var second = await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("New", content: "Text"), key);

        // Assert
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        Assert.Equal(await BodyAsync(first), await BodyAsync(second));
        await scenario.AssertOrderAsync("Brief", "New");
    }

    [Fact]
    public async Task Two_equal_requests_at_once_add_one_document()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");
        var key = Guid.NewGuid().ToString();

        // Act
        var responses = await Task.WhenAll(scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("New", content: "Text"), key), scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("New", content: "Text"), key));

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));
        Assert.Equal(await BodyAsync(responses[0]), await BodyAsync(responses[1]));
        await scenario.AssertOrderAsync("Brief", "New");
    }

    [Fact]
    public async Task Without_a_valid_key_nothing_is_added()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");

        // Act
        var missing = await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("New"), key: string.Empty);
        var malformed = await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("New"), key: "not-a-uuid");

        // Assert
        await WorkItemScenario.AssertProblemAsync(missing, HttpStatusCode.BadRequest, IdempotencyErrorCodes.KeyRequired);
        await WorkItemScenario.AssertProblemAsync(malformed, HttpStatusCode.BadRequest, IdempotencyErrorCodes.KeyRequired);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_key_with_other_texts_gets_400()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");
        var key = Guid.NewGuid().ToString();
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("New", content: "Text"), key)).StatusCode);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("New", content: "Another text"), key);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, IdempotencyErrorCodes.KeyReused);
        await scenario.AssertOrderAsync("Brief", "New");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<string> BodyAsync(HttpResponseMessage response) => response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
}
