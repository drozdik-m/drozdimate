using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Testing;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// Boundaries whose source is deleted, boundaries that are not loaded, and the checks of the database (R-04 of feature 010, test matrix row "Database").
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ProjectBoundaryMappingTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private static readonly TestBoundary[] Samples =
    [
        new(BoundaryType.Constraint, "Runs in Azure", "First line\n\nThird line", "Brief"),
        new(BoundaryType.Constraint, "Překlady 要件 🧪", Source: "Glossary"),
        new(BoundaryType.Assumption, "Texts are ready", "Only a description"),
        new(BoundaryType.Exclusion, "No migration"),
        new(BoundaryType.Exclusion, "No native app", Source: "Brief"),
    ];

    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Removing_a_document_clears_it_as_a_source_and_keeps_the_boundaries()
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
        var brief = loaded.Documents!.Single(e => e.Name.Value == "Brief");

        // Act
        loaded.RemoveDocument(brief.Id, brief.ConcurrencyToken);
        await context.SaveChangesAsync(TestContext.Current.CancellationToken);

        // Assert
        var stored = await ReadAsync(app, project.Id);
        Assert.Equal(Samples.Select(e => e.Text), stored.Select(e => e.Text.Value));
        Assert.Equal(["Překlady 要件 🧪"], stored.Where(e => e.SourceDocumentId is not null).Select(e => e.Text.Value));
    }

    [Fact]
    public async Task One_statement_deletes_a_project_with_its_boundaries_and_their_sources()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await CreateAsync(app, me);
        var ids = BoundariesOf(project).Select(e => e.Id).ToList();

        // Act: only the database cascades
        await ProjectTestData.DeleteWithOneStatementAsync(app.GetScopedService<AppDomainContext>(), project.Id);

        // Assert
        Assert.Null(await ProjectTestData.FindProjectAsync(app, project.Id));
        Assert.Equal(0, await ProjectTestData.CountBoundariesAsync(app, ids));
    }

    [Fact]
    public async Task Every_value_is_read_as_it_was_stored()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await CreateAsync(app, me);

        // Act
        var stored = await ProjectTestData.FindProjectWithBoundariesAsync(app, project.Id);

        // Assert
        Assert.NotNull(stored?.BoundaryList);
        Assert.Equal(project.BoundaryList?.ConcurrencyToken, stored.BoundaryList.ConcurrencyToken);
        Assert.Equal(BoundariesOf(project).Select(ValuesOf), BoundariesOf(stored).Select(ValuesOf));

        static object ValuesOf(ProjectBoundary boundary) => (
            boundary.Id,
            boundary.Type.Name.Key,
            boundary.Position,
            boundary.Text.Value,
            boundary.Description.Value,
            boundary.SourceDocumentId,
            boundary.ConcurrencyToken);
    }

    [Fact]
    public async Task Without_an_include_the_list_is_null_and_a_save_keeps_it()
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
        Assert.Null(loaded.BoundaryList);
        Assert.Equal(Samples.Length, (await ReadAsync(app, project.Id)).Count);
    }

    [Theory]
    [InlineData("Type", "risk", "CK_ProjectBoundary_Type")]
    [InlineData("Text", "", "CK_ProjectBoundary_Text")]
    [InlineData("Position", "0", "CK_ProjectBoundary_Position")]
    public async Task The_database_refuses_a_wrong_value(string column, string value, string constraint)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var id = BoundariesOf(await CreateAsync(app, me))[0].Id;
        var context = app.GetScopedService<AppDomainContext>();

        // Act: past the domain, which would refuse it first
        var exception = await Assert.ThrowsAsync<SqlException>(() => context.Database.ExecuteSqlAsync(
            $"""
            UPDATE [projects].[ProjectBoundary]
            SET [Type] = IIF({column} = N'Type', {value}, [Type]),
                [Text] = IIF({column} = N'Text', {value}, [Text]),
                [Position] = IIF({column} = N'Position', 0, [Position])
            WHERE [Id] = {id}
            """,
            TestContext.Current.CancellationToken));

        // Assert
        Assert.Contains(constraint, exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_database_takes_a_description_of_the_maximum_length_and_refuses_a_longer_one()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var id = BoundariesOf(await CreateAsync(app, me))[0].Id;
        var context = app.GetScopedService<AppDomainContext>();

        // Act
        var stored = await StoreAsync(BoundaryDescription.ValueMaxLength);
        var exception = await Assert.ThrowsAsync<SqlException>(() => StoreAsync(BoundaryDescription.ValueMaxLength + 1));

        // Assert
        Assert.Equal(1, stored);
        Assert.Contains("CK_ProjectBoundary_Description", exception.Message, StringComparison.Ordinal);

        Task<int> StoreAsync(int length) => context.Database.ExecuteSqlAsync(
            $"UPDATE [projects].[ProjectBoundary] SET [Description] = {new string('d', length)} WHERE [Id] = {id}",
            TestContext.Current.CancellationToken);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<Project> CreateAsync(TestedApp<Program> app, Guid me) => ProjectTestData.CreateProjectWithBoundariesAsync(app, "Garden", me, Samples);

    private static List<ProjectBoundary> BoundariesOf(Project project)
    {
        Assert.NotNull(project.BoundaryList);
        return [.. project.BoundaryList.Boundaries];
    }

    private static async Task<List<ProjectBoundary>> ReadAsync(TestedApp<Program> app, Guid id)
    {
        var project = await ProjectTestData.FindProjectWithBoundariesAsync(app, id);
        Assert.NotNull(project);
        return BoundariesOf(project);
    }
}
