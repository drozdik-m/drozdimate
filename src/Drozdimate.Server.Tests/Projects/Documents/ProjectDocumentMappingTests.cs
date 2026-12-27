using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Testing;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Projects.Documents;

/// <summary>
/// Documents and contents that are not loaded, and the checks of the database (R-03 of feature 009, test matrix row "Database").
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ProjectDocumentMappingTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Without_an_include_the_documents_are_null_and_a_save_keeps_them()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await CreateAsync(app, me);
        var context = app.GetScopedService<AppDomainContext>();
        var loaded = await context.AllProjects().AsSplitQuery().SingleAsync(e => e.Id == project.Id, TestContext.Current.CancellationToken);

        // Act
        loaded.Rename(ProjectName.CreateOrThrow("Garden 2027"), loaded.ConcurrencyToken);
        await context.SaveChangesAsync(TestContext.Current.CancellationToken);

        // Assert
        Assert.Null(loaded.Documents);
        Assert.Equal(["Brief", "Requirements"], (await ReadAsync(app, project.Id)).Select(e => e.Name.Value));
    }

    [Theory]
    [InlineData(true, true)]
    [InlineData(true, false)]
    [InlineData(false, true)]
    [InlineData(false, false)]
    public async Task An_include_of_no_documents_is_an_empty_list(bool tracked, bool split)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        var query = app.GetScopedService<AppDomainContext>().AllProjects().Include(e => e.Documents).Where(e => e.Id == project.Id);
        query = tracked ? query : query.AsNoTracking();
        query = split ? query.AsSplitQuery() : query.AsSingleQuery();

        // Act
        var loaded = await query.SingleAsync(TestContext.Current.CancellationToken);

        // Assert
        Assert.NotNull(loaded.Documents);
        Assert.Empty(loaded.Documents);
    }

    [Fact]
    public async Task An_include_of_the_documents_leaves_their_contents_out()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await CreateAsync(app, me);
        var query = app.GetScopedService<AppDomainContext>().AllProjects().AsSingleQuery().Include(e => e.Documents).Where(e => e.Id == project.Id);

        // Act
        var loaded = await query.SingleAsync(TestContext.Current.CancellationToken);

        // Assert
        Assert.DoesNotContain("ProjectDocumentContent", query.ToQueryString(), StringComparison.Ordinal);
        Assert.NotNull(loaded.Documents);
        Assert.Equal(2, loaded.Documents.Count());
        Assert.All(loaded.Documents, e => Assert.Null(e.Content));
    }

    [Fact]
    public async Task One_content_can_be_loaded_and_saved_alone()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await CreateAsync(app, me);
        var context = app.GetScopedService<AppDomainContext>();
        var loaded = await LoadWithDocumentsAsync(context, project.Id);
        var (brief, requirements) = (Find(loaded, "Brief"), Find(loaded, "Requirements"));

        // Act
        await context.Entry(brief).Reference(e => e.Content).LoadAsync(TestContext.Current.CancellationToken);
        var definition = ProjectTestData.DocumentDefinition("Brief") with { Text = ProjectDocumentText.CreateOrThrow("Changed") };
        loaded.UpdateDocument(brief.Id, definition, brief.ConcurrencyToken, me, ProjectTestData.DocumentsAddedAt.AddDays(1));
        await context.SaveChangesAsync(TestContext.Current.CancellationToken);

        // Assert
        Assert.Null(requirements.Content);
        Assert.Equal(["Changed", "# Requirements\n\nThe text of Requirements."], (await ReadAsync(app, project.Id)).Select(e => e.Content?.Text.Value));
        Assert.Equal(2, await CountContentsAsync(app, project));
    }

    [Fact]
    public async Task Removing_a_document_removes_its_content_that_was_not_loaded()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await CreateAsync(app, me);
        var context = app.GetScopedService<AppDomainContext>();
        var loaded = await context.AllProjects().AsSplitQuery()
            .Include(e => e.Documents)
            .Include(e => e.BoundaryList)
            .SingleAsync(e => e.Id == project.Id, TestContext.Current.CancellationToken);
        var brief = Find(loaded, "Brief");

        // Act
        loaded.RemoveDocument(brief.Id, brief.ConcurrencyToken);
        await context.SaveChangesAsync(TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(["Requirements"], (await ReadAsync(app, project.Id)).Select(e => e.Name.Value));
        Assert.Equal(1, await CountContentsAsync(app, project));
    }

    [Fact]
    public async Task Every_value_is_read_as_it_was_stored()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await CreateAsync(app, me);

        // Act
        var stored = await ReadAsync(app, project.Id);

        // Assert
        Assert.NotNull(project.Documents);
        Assert.Equal(project.Documents.Select(ValuesOf), stored.Select(ValuesOf));
        Assert.Equal([ProjectDocumentState.Current, ProjectDocumentState.Outdated], stored.Select(e => e.State));

        static object ValuesOf(ProjectDocument document) => (
            document.Id,
            document.Name.Value,
            document.ShortDescription.Value,
            document.Origin.Value,
            document.State.Name.Key,
            document.Position,
            document.LastChange.At,
            document.LastChange.UserId,
            document.ConcurrencyToken,
            document.Content?.Text.Value);
    }

    [Theory]
    [InlineData("Name", "", "CK_ProjectDocument_Name")]
    [InlineData("State", "draft", "CK_ProjectDocument_State")]
    [InlineData("Position", "0", "CK_ProjectDocument_Position")]
    public async Task The_database_refuses_a_wrong_value_of_a_document(string column, string value, string constraint)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await CreateAsync(app, me);
        var id = Find(project, "Brief").Id;
        var context = app.GetScopedService<AppDomainContext>();

        // Act: past the domain, which would refuse it first
        var exception = await Assert.ThrowsAsync<SqlException>(() => context.Database.ExecuteSqlAsync(
            $"""
            UPDATE [projects].[ProjectDocument]
            SET [Name] = IIF({column} = N'Name', {value}, [Name]),
                [State] = IIF({column} = N'State', {value}, [State]),
                [Position] = IIF({column} = N'Position', 0, [Position])
            WHERE [Id] = {id}
            """,
            TestContext.Current.CancellationToken));

        // Assert
        Assert.Contains(constraint, exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_database_takes_a_content_of_the_maximum_length_and_refuses_a_longer_one()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await CreateAsync(app, me);
        var id = Find(project, "Brief").Id;
        var context = app.GetScopedService<AppDomainContext>();

        // Act
        var stored = await StoreAsync(ProjectDocumentText.ValueMaxLength);
        var exception = await Assert.ThrowsAsync<SqlException>(() => StoreAsync(ProjectDocumentText.ValueMaxLength + 1));

        // Assert
        Assert.Equal(1, stored);
        Assert.Contains("CK_ProjectDocumentContent_Text", exception.Message, StringComparison.Ordinal);

        Task<int> StoreAsync(int length) => context.Database.ExecuteSqlAsync(
            $"UPDATE [projects].[ProjectDocumentContent] SET [Text] = {new string('d', length)} WHERE [DocumentId] = {id}",
            TestContext.Current.CancellationToken);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<Project> CreateAsync(TestedApp<Program> app, Guid me)
        => ProjectTestData.CreateProjectWithDocumentsAsync(app, "Garden", me, ("Brief", ProjectDocumentState.Current), ("Requirements", ProjectDocumentState.Outdated));

    private static Task<Project> LoadWithDocumentsAsync(AppDomainContext context, Guid id)
        => context.AllProjects().AsSplitQuery().Include(e => e.Documents).SingleAsync(e => e.Id == id, TestContext.Current.CancellationToken);

    private static ProjectDocument Find(Project project, string name)
    {
        Assert.NotNull(project.Documents);
        return project.Documents.Single(e => e.Name.Value == name);
    }

    private static async Task<List<ProjectDocument>> ReadAsync(TestedApp<Program> app, Guid id)
    {
        var project = await ProjectTestData.FindProjectWithDocumentsAsync(app, id);
        Assert.NotNull(project?.Documents);
        return [.. project.Documents];
    }

    private static Task<int> CountContentsAsync(TestedApp<Program> app, Project project)
        => ProjectTestData.CountContentsAsync(app, project.Documents?.Select(e => e.Id) ?? []);
}
