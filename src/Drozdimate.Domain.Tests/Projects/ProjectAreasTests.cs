using Drozdimate.Domain.Projects;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects;

/// <summary>
/// The area behaviour of <see cref="Project"/>.
/// </summary>
public class ProjectAreasTests
{
    private static readonly Guid Creator = Guid.CreateVersion7();

    [Fact]
    public void A_new_project_has_no_areas_and_incomplete_shares()
    {
        // Act
        var project = NewProject();

        // Assert
        Assert.Empty(project.Areas);
        Assert.Equal(0, project.AreaShareTotal);
        Assert.False(project.HasCompleteAreaShares);
        Assert.NotEqual(Guid.Empty, project.AreasConcurrencyToken);
    }

    [Fact]
    public void SetUpAreas_adds_the_areas_in_order_with_positions_from_1()
    {
        // Arrange
        var project = NewProject();
        var version = project.AreasConcurrencyToken;

        // Act
        project.SetUpAreas([Def("Analysis", 15, "Requirements."), Def("Implementation", 85), Def("Others", 0)]);

        // Assert
        Assert.Equal(["Analysis", "Implementation", "Others"], Names(project));
        Assert.Equal([1, 2, 3], project.Areas.Select(e => e.Position));
        var analysis = project.Areas.First();
        Assert.Equal("Requirements.", analysis.Description.Value);
        Assert.Equal(15, analysis.TargetWorkloadShare.Value);
        Assert.Equal(7, analysis.Id.Version);
        Assert.NotEqual(version, project.AreasConcurrencyToken);
        Assert.Equal(100, project.AreaShareTotal);
        Assert.True(project.HasCompleteAreaShares);
    }

    [Fact]
    public void SetUpAreas_accepts_the_maximum_number_of_areas()
    {
        // Arrange
        var project = NewProject();

        // Act
        project.SetUpAreas(Defs(Project.MaxAreas));

        // Assert
        Assert.Equal(Project.MaxAreas, project.Areas.Count());
        AssertPositionsWithoutGaps(project);
    }

    [Fact]
    public void SetUpAreas_is_refused_on_a_project_with_areas()
    {
        // Arrange
        var project = WithAreas(("Design", 100));
        var version = project.AreasConcurrencyToken;

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.SetUpAreas([Def("Analysis")]));

        // Assert
        Assert.Equal(Project.AreasNotEmptyErrorCode, exception.Code?.Key);
        Assert.Equal(["Design"], Names(project));
        Assert.Equal(version, project.AreasConcurrencyToken);
    }

    [Fact]
    public void SetUpAreas_rejects_an_empty_list()
    {
        // Arrange
        var project = NewProject();

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.SetUpAreas([]));

        // Assert
        Assert.Equal(Project.AreasRequiredErrorCode, exception.Code?.Key);
        Assert.Empty(project.Areas);
    }

    [Fact]
    public void SetUpAreas_rejects_more_than_the_maximum_and_adds_nothing()
    {
        // Arrange
        var project = NewProject();

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.SetUpAreas(Defs(Project.MaxAreas + 1)));

        // Assert
        Assert.Equal(Project.AreaLimitReachedErrorCode, exception.Code?.Key);
        Assert.Empty(project.Areas);
    }

    [Theory]
    [InlineData("design")]
    [InlineData("DESIGN")]
    [InlineData("Ｄｅｓｉｇｎ")]
    public void SetUpAreas_rejects_duplicate_names_in_any_case_or_width_and_adds_nothing(string duplicate)
    {
        // Arrange
        var project = NewProject();

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.SetUpAreas([Def("Analysis"), Def("Design"), Def(duplicate)]));

        // Assert
        Assert.Equal(Project.AreaNameTakenErrorCode, exception.Code?.Key);
        Assert.True(exception.DetailsDictionary.ContainsKey("Areas[2].Name"));
        Assert.Empty(project.Areas);
    }

    [Fact]
    public void AddArea_places_the_area_last_and_changes_the_list_version()
    {
        // Arrange
        var project = WithAreas(("Analysis", 50), ("Design", 50));
        var version = project.AreasConcurrencyToken;

        // Act
        var area = project.AddArea(Def("Support", 0));

        // Assert
        Assert.Equal(3, area.Position);
        Assert.Equal(["Analysis", "Design", "Support"], Names(project));
        Assert.NotEqual(version, project.AreasConcurrencyToken);
    }

    [Fact]
    public void AddArea_accepts_the_last_area_up_to_the_maximum_and_refuses_one_more()
    {
        // Arrange
        var project = NewProject();
        project.SetUpAreas(Defs(Project.MaxAreas - 1));

        // Act
        project.AddArea(Def("Last"));
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.AddArea(Def("One too many")));

        // Assert
        Assert.Equal(Project.AreaLimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal(Project.MaxAreas, project.Areas.Count());
    }

    [Theory]
    [InlineData("design")]
    [InlineData(" Design ")]
    [InlineData("Ｄｅｓｉｇｎ")]
    public void AddArea_refuses_a_name_taken_in_any_case_or_width(string name)
    {
        // Arrange
        var project = WithAreas(("Design", 100));
        var version = project.AreasConcurrencyToken;

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.AddArea(Def(name)));

        // Assert
        Assert.Equal(Project.AreaNameTakenErrorCode, exception.Code?.Key);
        Assert.True(exception.DetailsDictionary.ContainsKey(nameof(ProjectArea.Name)));
        Assert.Single(project.Areas);
        Assert.Equal(version, project.AreasConcurrencyToken);
    }

    [Fact]
    public void AddArea_accepts_a_name_that_differs_only_in_accents()
    {
        // Arrange: the database collation is accent-sensitive, so these are two names
        var project = WithAreas(("Analyza", 100));

        // Act
        project.AddArea(Def("Analýza"));

        // Assert
        Assert.Equal(2, project.Areas.Count());
    }

    [Fact]
    public void UpdateArea_stores_the_content_and_regenerates_the_area_and_list_versions()
    {
        // Arrange
        var project = WithAreas(("Analysis", 50), ("Others", 50));
        var (analysis, others) = (project.Areas.First(), project.Areas.Last());
        var (analysisVersion, othersVersion, listVersion) = (analysis.ConcurrencyToken, others.ConcurrencyToken, project.AreasConcurrencyToken);

        // Act
        project.UpdateArea(others.Id, Def("Support", 40, "Help desk."), othersVersion);

        // Assert
        Assert.Equal("Support", others.Name.Value);
        Assert.Equal("Help desk.", others.Description.Value);
        Assert.Equal(40, others.TargetWorkloadShare.Value);
        Assert.NotEqual(othersVersion, others.ConcurrencyToken);
        Assert.NotEqual(listVersion, project.AreasConcurrencyToken);
        Assert.Equal(analysisVersion, analysis.ConcurrencyToken);
        Assert.Equal(90, project.AreaShareTotal);
        Assert.False(project.HasCompleteAreaShares);
    }

    [Fact]
    public void UpdateArea_allows_a_change_of_letter_case_of_the_own_name()
    {
        // Arrange
        var project = WithAreas(("others", 100));
        var area = project.Areas.Single();

        // Act
        project.UpdateArea(area.Id, Def("Others", 100), area.ConcurrencyToken);

        // Assert
        Assert.Equal("Others", area.Name.Value);
    }

    [Fact]
    public void UpdateArea_refuses_the_name_of_another_area()
    {
        // Arrange
        var project = WithAreas(("Analysis", 50), ("Design", 50));
        var design = project.Areas.Last();

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.UpdateArea(design.Id, Def("ANALYSIS"), design.ConcurrencyToken));

        // Assert
        Assert.Equal(Project.AreaNameTakenErrorCode, exception.Code?.Key);
        Assert.Equal("Design", design.Name.Value);
    }

    [Fact]
    public void UpdateArea_refuses_a_stale_area_version_and_changes_nothing()
    {
        // Arrange
        var project = WithAreas(("Design", 100));
        var area = project.Areas.Single();
        var staleVersion = area.ConcurrencyToken;
        project.UpdateArea(area.Id, Def("Design", 90), staleVersion);
        var listVersion = project.AreasConcurrencyToken;

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.UpdateArea(area.Id, Def("UX", 10), staleVersion));

        // Assert
        Assert.Equal(Project.AreaChangedErrorCode, exception.Code?.Key);
        Assert.Equal("Design", area.Name.Value);
        Assert.Equal(listVersion, project.AreasConcurrencyToken);
    }

    [Fact]
    public void UpdateArea_refuses_an_unknown_area()
    {
        // Arrange
        var project = WithAreas(("Design", 100));

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.UpdateArea(Guid.CreateVersion7(), Def("UX"), Guid.CreateVersion7()));
    }

    [Theory]
    [InlineData(0, new[] { "B", "C", "D" })]
    [InlineData(1, new[] { "A", "C", "D" })]
    [InlineData(3, new[] { "A", "B", "C" })]
    public void RemoveArea_closes_the_gap(int index, string[] expected)
    {
        // Arrange
        var project = WithAreas(("A", 25), ("B", 25), ("C", 25), ("D", 25));
        var area = project.Areas.ElementAt(index);
        var listVersion = project.AreasConcurrencyToken;

        // Act
        project.RemoveArea(area.Id, area.ConcurrencyToken, expectedWorkItemCount: 0);

        // Assert
        Assert.Equal(expected, Names(project));
        AssertPositionsWithoutGaps(project);
        Assert.NotEqual(listVersion, project.AreasConcurrencyToken);
    }

    [Fact]
    public void RemoveArea_of_the_only_area_leaves_no_areas()
    {
        // Arrange
        var project = WithAreas(("Everything", 100));
        var area = project.Areas.Single();

        // Act
        project.RemoveArea(area.Id, area.ConcurrencyToken, expectedWorkItemCount: 0);

        // Assert
        Assert.Empty(project.Areas);
        Assert.Equal(0, project.AreaShareTotal);
        Assert.False(project.HasCompleteAreaShares);
    }

    [Fact]
    public void RemoveArea_refuses_a_stale_area_version()
    {
        // Arrange
        var project = WithAreas(("Design", 100));
        var area = project.Areas.Single();
        var staleVersion = area.ConcurrencyToken;
        project.UpdateArea(area.Id, Def("Design", 50), staleVersion);

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.RemoveArea(area.Id, staleVersion, expectedWorkItemCount: 0));

        // Assert
        Assert.Equal(Project.AreaChangedErrorCode, exception.Code?.Key);
        Assert.Single(project.Areas);
    }

    [Fact]
    public void RemoveArea_refuses_an_unknown_area()
    {
        // Arrange
        var project = WithAreas(("Design", 100));

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.RemoveArea(Guid.CreateVersion7(), Guid.CreateVersion7(), expectedWorkItemCount: 0));
    }

    [Theory]
    [InlineData("D", 1, new[] { "D", "A", "B", "C" })]
    [InlineData("C", 2, new[] { "A", "C", "B", "D" })]
    [InlineData("A", 4, new[] { "B", "C", "D", "A" })]
    [InlineData("B", 3, new[] { "A", "C", "B", "D" })]
    public void MoveArea_moves_the_area_and_shifts_the_others(string name, int position, string[] expected)
    {
        // Arrange
        var project = WithAreas(("A", 25), ("B", 25), ("C", 25), ("D", 25));
        var areaVersions = project.Areas.ToDictionary(e => e.Id, e => e.ConcurrencyToken);
        var listVersion = project.AreasConcurrencyToken;
        var area = project.Areas.Single(e => e.Name.Value == name);

        // Act
        project.MoveArea(area.Id, position, listVersion);

        // Assert
        Assert.Equal(expected, Names(project));
        AssertPositionsWithoutGaps(project);
        Assert.NotEqual(listVersion, project.AreasConcurrencyToken);
        Assert.All(project.Areas, e => Assert.Equal(areaVersions[e.Id], e.ConcurrencyToken));
    }

    [Fact]
    public void MoveArea_to_the_current_position_changes_nothing()
    {
        // Arrange
        var project = WithAreas(("A", 50), ("B", 50));
        var listVersion = project.AreasConcurrencyToken;
        var b = project.Areas.Last();

        // Act
        project.MoveArea(b.Id, 2, listVersion);

        // Assert
        Assert.Equal(["A", "B"], Names(project));
        Assert.Equal(listVersion, project.AreasConcurrencyToken);
    }

    [Fact]
    public void MoveArea_in_a_one_area_list_to_position_1_changes_nothing()
    {
        // Arrange
        var project = WithAreas(("Only", 100));
        var listVersion = project.AreasConcurrencyToken;

        // Act
        project.MoveArea(project.Areas.Single().Id, 1, listVersion);

        // Assert
        Assert.Equal(listVersion, project.AreasConcurrencyToken);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(3)]
    [InlineData(-1)]
    public void MoveArea_refuses_a_position_outside_the_list(int position)
    {
        // Arrange
        var project = WithAreas(("A", 50), ("B", 50));
        var listVersion = project.AreasConcurrencyToken;

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.MoveArea(project.Areas.First().Id, position, listVersion));

        // Assert
        Assert.Equal(Project.AreaPositionOutOfRangeErrorCode, exception.Code?.Key);
        Assert.True(exception.DetailsDictionary.ContainsKey(nameof(ProjectArea.Position)));
        Assert.Equal(["A", "B"], Names(project));
    }

    [Fact]
    public void MoveArea_refuses_a_stale_list_version()
    {
        // Arrange: a save of any area changes the list version
        var project = WithAreas(("A", 50), ("B", 50));
        var staleVersion = project.AreasConcurrencyToken;
        var a = project.Areas.First();
        project.UpdateArea(a.Id, Def("A", 60), a.ConcurrencyToken);

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.MoveArea(a.Id, 2, staleVersion));

        // Assert
        Assert.Equal(Project.AreasChangedErrorCode, exception.Code?.Key);
        Assert.Equal(["A", "B"], Names(project));
    }

    [Fact]
    public void MoveArea_refuses_an_unknown_area()
    {
        // Arrange
        var project = WithAreas(("A", 100));

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.MoveArea(Guid.CreateVersion7(), 1, project.AreasConcurrencyToken));
    }

    [Theory]
    [InlineData(new[] { 40, 50 }, 90, false)]
    [InlineData(new[] { 40, 60 }, 100, true)]
    [InlineData(new[] { 60, 50 }, 110, false)]
    [InlineData(new[] { 100, 0 }, 100, true)]
    public void AreaShareTotal_sums_the_shares_and_HasCompleteAreaShares_needs_exactly_100(int[] shares, int total, bool complete)
    {
        // Arrange
        var project = NewProject();
        project.SetUpAreas([.. shares.Select((share, i) => Def($"Area {i}", share))]);

        // Act & Assert
        Assert.Equal(total, project.AreaShareTotal);
        Assert.Equal(complete, project.HasCompleteAreaShares);
    }

    [Fact]
    public void Area_changes_leave_the_project_version_alone()
    {
        // Arrange
        var project = NewProject();
        var projectVersion = project.ConcurrencyToken;

        // Act
        project.SetUpAreas([Def("A", 50), Def("B", 50)]);
        var a = project.Areas.First();
        project.AddArea(Def("C"));
        project.UpdateArea(a.Id, Def("A", 40), a.ConcurrencyToken);
        project.MoveArea(a.Id, 3, project.AreasConcurrencyToken);
        project.RemoveArea(a.Id, a.ConcurrencyToken, expectedWorkItemCount: 0);

        // Assert
        Assert.Equal(projectVersion, project.ConcurrencyToken);
    }

    private static Project NewProject() => Project.Create(ProjectName.CreateOrThrow("Garden"), Creator);

    private static Project WithAreas(params (string Name, int Share)[] areas)
    {
        var project = NewProject();
        project.SetUpAreas([.. areas.Select(e => Def(e.Name, e.Share))]);
        return project;
    }

    private static ProjectAreaDefinition Def(string name, int share = 0, string description = "")
        => new(ProjectAreaName.CreateOrThrow(name), ProjectAreaDescription.CreateOrThrow(description), WorkloadShare.CreateOrThrow(share));

    private static ProjectAreaDefinition[] Defs(int count)
        => [.. Enumerable.Range(1, count).Select(i => Def($"Area {i}"))];

    private static string[] Names(Project project) => [.. project.Areas.Select(e => e.Name.Value)];

    private static void AssertPositionsWithoutGaps(Project project)
        => Assert.Equal(Enumerable.Range(1, project.Areas.Count()), project.Areas.Select(e => e.Position));
}
