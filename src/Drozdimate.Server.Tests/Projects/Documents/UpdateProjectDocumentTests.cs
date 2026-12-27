using System.Net;
using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Server.Tests.Projects.WorkItems;
using Drozdimate.Server.Tests.Users;

namespace Drozdimate.Server.Tests.Projects.Documents;

/// <summary>
/// <c>PUT /api/projects/{projectId}/documents/{documentId}</c> (contracts/http-api.md of feature 009, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class UpdateProjectDocumentTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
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
    public async Task The_four_texts_are_stored_with_a_new_version_time_and_member()
    {
        // Arrange
        var editor = await _data.SignInAsync(UserTestData.NewSubject(), "Petr Example");
        await using var scenario = await DocumentScenario.CreateAsync(_data, ["Brief", "Glossary"], (project, _) => project.AddMember(editor));
        await using var editorApp = scenario.AppOf(editor);
        var brief = scenario["Brief"];

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}", DocumentScenario.Save(brief.ConcurrencyToken, "Client brief", "Short", "By e-mail", "New\r\n\ncontent "), app: editorApp);

        // Assert
        var model = await WorkItemScenario.ReadAsync<ProjectDocumentListModel>(response);
        Assert.Equal((brief.Id, "Client brief", "Short", "By e-mail", 1), (model.Id, model.Name, model.ShortDescription, model.Origin, model.Position));
        Assert.Equal((scenario.Time.GetUtcNow(), "Petr Example"), (model.LastChangedAt, model.LastChangedBy));
        Assert.NotEqual(brief.ConcurrencyToken, model.Version);

        var stored = await scenario.ReadStoredAsync();
        var storedBrief = stored.Documents!.First();
        Assert.Equal(("Client brief", "Short", "By e-mail", "New\r\n\ncontent "), (storedBrief.Name.Value, storedBrief.ShortDescription.Value, storedBrief.Origin.Value, storedBrief.Content!.Text.Value));
        Assert.Equal((model.Version, editor), (storedBrief.ConcurrencyToken, storedBrief.LastChange.UserId));

        // The other document and the list stay
        var glossary = stored.Documents!.Last();
        Assert.Equal((scenario["Glossary"].ConcurrencyToken, scenario["Glossary"].Content!.Text.Value), (glossary.ConcurrencyToken, glossary.Content!.Text.Value));
        Assert.Equal(scenario.Project.DocumentsConcurrencyToken, stored.DocumentsConcurrencyToken);
    }

    [Fact]
    public async Task A_document_may_change_the_letter_case_of_its_own_name()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");
        var brief = scenario["Brief"];

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}", DocumentScenario.Save(brief.ConcurrencyToken, "BRIEF"));

        // Assert
        Assert.Equal("BRIEF", (await WorkItemScenario.ReadAsync<ProjectDocumentListModel>(response)).Name);
        await scenario.AssertOrderAsync("BRIEF");
    }

    [Fact]
    public async Task A_mark_and_a_move_by_others_do_not_refuse_the_save_and_are_kept()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief", "Glossary");
        var brief = scenario["Brief"];
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}/state", new { state = "outdated" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}/position", new { position = 2, version = scenario.Project.DocumentsConcurrencyToken })).StatusCode);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}", DocumentScenario.Save(brief.ConcurrencyToken, "Saved"));

        // Assert
        var model = await WorkItemScenario.ReadAsync<ProjectDocumentListModel>(response);
        Assert.Equal(("Saved", ProjectDocumentStateModel.Outdated, 2), (model.Name, model.State, model.Position));
        await scenario.AssertOrderAsync("Glossary", "Saved");
        Assert.Equal(ProjectDocumentState.Outdated, (await scenario.ReadStoredAsync(brief.Id)).State);
    }

    [Fact]
    public async Task Two_documents_saved_at_once_are_both_stored()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief", "Glossary");

        // Act
        var responses = await Task.WhenAll(
            scenario.SendAsync(HttpMethod.Put, $"/{scenario["Brief"].Id}", DocumentScenario.Save(scenario["Brief"].ConcurrencyToken, "One")),
            scenario.SendAsync(HttpMethod.Put, $"/{scenario["Glossary"].Id}", DocumentScenario.Save(scenario["Glossary"].ConcurrencyToken, "Two")));

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));
        await scenario.AssertOrderAsync("One", "Two");
    }

    [Fact]
    public async Task Of_two_saves_of_one_document_at_once_one_is_refused()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");
        var brief = scenario["Brief"];

        // Act
        var responses = await Task.WhenAll(
            scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}", DocumentScenario.Save(brief.ConcurrencyToken, "Mine")),
            scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}", DocumentScenario.Save(brief.ConcurrencyToken, "Theirs")));

        // Assert
        var stored = Assert.Single(responses, e => e.StatusCode == HttpStatusCode.OK);
        await WorkItemScenario.AssertProblemAsync(responses.Single(e => e != stored), HttpStatusCode.Conflict, ProjectDocumentErrorCodes.DocumentChanged);
        await scenario.AssertOrderAsync((await WorkItemScenario.ReadAsync<ProjectDocumentListModel>(stored)).Name);
    }

    [Fact]
    public async Task Of_two_documents_renamed_to_one_name_at_once_one_is_refused()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief", "Glossary");

        // Act
        var responses = await Task.WhenAll(
            scenario.SendAsync(HttpMethod.Put, $"/{scenario["Brief"].Id}", DocumentScenario.Save(scenario["Brief"].ConcurrencyToken, "Same")),
            scenario.SendAsync(HttpMethod.Put, $"/{scenario["Glossary"].Id}", DocumentScenario.Save(scenario["Glossary"].ConcurrencyToken, "Same")));

        // Assert
        var stored = Assert.Single(responses, e => e.StatusCode == HttpStatusCode.OK);
        await WorkItemScenario.AssertProblemAsync(responses.Single(e => e != stored), HttpStatusCode.BadRequest, ProjectDocumentErrorCodes.NameTaken);
        Assert.Single((await scenario.ReadStoredAsync()).Documents!, e => e.Name.Value == "Same");
    }

    [Fact]
    public async Task Texts_saved_by_someone_else_are_not_overwritten()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");
        var brief = scenario["Brief"];
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}", DocumentScenario.Save(brief.ConcurrencyToken, "Brief", content: "Theirs"))).StatusCode);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}", DocumentScenario.Save(brief.ConcurrencyToken, "Brief", content: "Mine"));

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectDocumentErrorCodes.DocumentChanged);
        Assert.Equal("Theirs", (await scenario.ReadStoredAsync(brief.Id)).Content!.Text.Value);
    }

    [Fact]
    public async Task A_name_of_another_document_gets_400()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief", "Glossary");
        var brief = scenario["Brief"];

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}", DocumentScenario.Save(brief.ConcurrencyToken, "glossary"));

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, ProjectDocumentErrorCodes.NameTaken);
        await scenario.AssertUnchangedAsync();
    }

    [Theory]
    [MemberData(nameof(InvalidTexts))]
    public async Task A_text_that_breaks_a_rule_gets_400_and_nothing_is_stored(string name, string shortDescription, string origin, string content, string code, string field)
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");
        var brief = scenario["Brief"];

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}", DocumentScenario.Save(brief.ConcurrencyToken, name, shortDescription, origin, content));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var (actualCode, errors) = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(code, actualCode);
        Assert.Contains(field, errors.Keys);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_missing_version_gets_400()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{scenario["Brief"].Id}", DocumentScenario.Texts("Brief"));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_deleted_document_gets_404()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief", "Glossary");
        var brief = scenario["Brief"];
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Delete, $"/{brief.Id}?version={brief.ConcurrencyToken}")).StatusCode);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}", DocumentScenario.Save(brief.ConcurrencyToken, "Brief"));

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        await scenario.AssertOrderAsync("Glossary");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
