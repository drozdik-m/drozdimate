using System.Net;
using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Documents;

/// <summary>
/// <c>POST /api/projects/{projectId}/documents</c> (contracts/http-api.md of feature 009, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AddProjectDocumentTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets the texts that break a rule, with the code and the field of the answer.
    /// </summary>
    public static TheoryData<string, string, string, string, string, string> InvalidTexts => new()
    {
        { "  ", string.Empty, string.Empty, string.Empty, ProjectDocumentErrorCodes.NameEmpty, "Name" },
        { "Two\nlines", string.Empty, string.Empty, string.Empty, ProjectDocumentErrorCodes.NameNotOneLine, "Name" },
        { new string('x', ProjectDocumentLimits.NameMaxLength + 1), string.Empty, string.Empty, string.Empty, ProjectDocumentErrorCodes.NameTooLong, "Name" },
        { "Name", new string('x', ProjectDocumentLimits.ShortDescriptionMaxLength + 1), string.Empty, string.Empty, ProjectDocumentErrorCodes.ShortDescriptionTooLong, "ShortDescription" },
        { "Name", string.Empty, "Two\nlines", string.Empty, ProjectDocumentErrorCodes.OriginNotOneLine, "Origin" },
        { "Name", string.Empty, new string('x', ProjectDocumentLimits.OriginMaxLength + 1), string.Empty, ProjectDocumentErrorCodes.OriginTooLong, "Origin" },
        { "Name", string.Empty, string.Empty, new string('x', ProjectDocumentLimits.ContentMaxLength + 1), ProjectDocumentErrorCodes.ContentTooLong, "Content" },
    };

    [Fact]
    public async Task The_document_is_stored_last_with_trimmed_name_and_origin_and_other_texts_as_sent()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");

        // Act
        var response = await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts(" Requirements ", " Agreed\n\nwith *care* ", " https://example.com/a.docx ", "\n# Scope\r\n\r\n  - one  \n"));

        // Assert
        var model = await WorkItemScenario.ReadAsync<ProjectDocumentListModel>(response);
        Assert.Equal(("Requirements", " Agreed\n\nwith *care* ", "https://example.com/a.docx"), (model.Name, model.ShortDescription, model.Origin));
        Assert.Equal((ProjectDocumentStateModel.Current, 2), (model.State, model.Position));
        Assert.Equal((scenario.Time.GetUtcNow(), DocumentScenario.MyName), (model.LastChangedAt, model.LastChangedBy));

        await scenario.AssertOrderAsync("Brief", "Requirements");
        var stored = await scenario.ReadStoredAsync(model.Id);
        Assert.Equal("\n# Scope\r\n\r\n  - one  \n", stored.Content!.Text.Value);
        Assert.Equal((scenario.Time.GetUtcNow(), scenario.Me, model.Version), (stored.LastChange.At, stored.LastChange.UserId, stored.ConcurrencyToken));
        Assert.NotEqual(scenario.Project.DocumentsConcurrencyToken, (await scenario.ReadStoredAsync()).DocumentsConcurrencyToken);
    }

    [Fact]
    public async Task Every_text_may_reach_its_limit()
    {
        // Arrange
        var (name, shortDescription) = (new string('x', ProjectDocumentLimits.NameMaxLength), new string('x', ProjectDocumentLimits.ShortDescriptionMaxLength));
        var (origin, content) = (new string('x', ProjectDocumentLimits.OriginMaxLength), new string('x', ProjectDocumentLimits.ContentMaxLength));
        await using var scenario = await DocumentScenario.CreateAsync(_data);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts(name, shortDescription, origin, content));

        // Assert
        var model = await WorkItemScenario.ReadAsync<ProjectDocumentListModel>(response);
        var stored = await scenario.ReadStoredAsync(model.Id);
        Assert.Equal((name, shortDescription, origin), (stored.Name.Value, stored.ShortDescription.Value, stored.Origin.Value));
        Assert.Equal(content.Length, stored.Content!.Text.Value.Length);
    }

    [Theory]
    [MemberData(nameof(InvalidTexts))]
    public async Task A_text_that_breaks_a_rule_gets_400_and_nothing_is_stored(string name, string shortDescription, string origin, string content, string code, string field)
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");

        // Act
        var response = await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts(name, shortDescription, origin, content));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var (actualCode, errors) = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(code, actualCode);
        Assert.Contains(field, errors.Keys);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_missing_text_gets_400()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");

        // Act
        var response = await scenario.SendAsync(HttpMethod.Post, string.Empty, new { name = "Only a name" });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Theory]
    [InlineData("Client brief", "CLIENT BRIEF")]
    [InlineData("Client brief", "Ｃlient brief")]
    [InlineData("Client brief", "  Client brief ")]
    [InlineData("Strasse", "Straße")] // Only the database takes these two for one name
    public async Task A_name_in_use_gets_400(string existing, string name)
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(
            _data,
            [existing],
            (project, me) => project.MarkDocument(project.Documents!.Single().Id, ProjectDocumentState.Outdated, me, ProjectTestData.DocumentsAddedAt));

        // Act
        var response = await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts(name));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var (code, errors) = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(ProjectDocumentErrorCodes.NameTaken, code);
        Assert.Contains("Name", errors.Keys);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task The_last_free_place_can_be_used_and_no_more()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, [.. Enumerable.Range(1, ProjectDocumentLimits.MaxDocuments - 1).Select(i => $"Document {i}")]);

        // Act
        var last = await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("The last one"));
        var tooMany = await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("One too many"));

        // Assert
        Assert.Equal(ProjectDocumentLimits.MaxDocuments, (await WorkItemScenario.ReadAsync<ProjectDocumentListModel>(last)).Position);
        await WorkItemScenario.AssertProblemAsync(tooMany, HttpStatusCode.BadRequest, ProjectDocumentErrorCodes.LimitReached);
        Assert.Equal(ProjectDocumentLimits.MaxDocuments, (await scenario.ReadStoredAsync()).Documents!.Count());
    }

    [Fact]
    public async Task Documents_added_at_once_are_all_stored()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");

        // Act
        var responses = await Task.WhenAll(
            scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("One")),
            scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("Two")));

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));
        var stored = (await scenario.ReadStoredAsync()).Documents!.ToList();
        Assert.Equal(["Brief", "One", "Two"], stored.Select(e => e.Name.Value).Order());
        Assert.Equal([1, 2, 3], stored.Select(e => e.Position));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
