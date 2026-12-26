using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Estimation;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects;

public class ProjectTests
{
    private static readonly Guid Creator = Guid.CreateVersion7();

    private static readonly Guid OtherUser = Guid.CreateVersion7();

    [Fact]
    public void Create_makes_the_creator_the_only_member_with_an_empty_description()
    {
        // Act
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), Creator);

        // Assert
        Assert.Equal(ProjectName.CreateOrThrow("Garden"), project.Name);
        Assert.Equal(ProjectDescription.Empty, project.Description);
        var member = Assert.Single(project.Members);
        Assert.Equal(Creator, member.UserId);
        Assert.Equal(7, project.Id.Version);
        Assert.Equal(7, member.Id.Version);
        Assert.NotEqual(Guid.Empty, project.ConcurrencyToken);
    }

    [Fact]
    public void Create_starts_with_the_default_estimation_settings()
    {
        // Act
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), Creator);

        // Assert
        Assert.Equal(EstimationSettings.Default, project.EstimationSettings);
        Assert.NotEqual(Guid.Empty, project.EstimationConcurrencyToken);
    }

    [Fact]
    public void Create_rejects_a_missing_creator()
    {
        // Act & Assert
        Assert.Throws<ArgumentException>(() => Project.Create(ProjectName.CreateOrThrow("Garden"), Guid.Empty));
    }

    [Fact]
    public void Rename_sets_the_name_and_a_new_version()
    {
        // Arrange
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), Creator);
        var version = project.ConcurrencyToken;

        // Act
        project.Rename(ProjectName.CreateOrThrow("Garden 2027"), version);

        // Assert
        Assert.Equal(ProjectName.CreateOrThrow("Garden 2027"), project.Name);
        Assert.NotEqual(version, project.ConcurrencyToken);
    }

    [Fact]
    public void Rename_rejects_a_stale_version_and_changes_nothing()
    {
        // Arrange
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), Creator);
        var staleVersion = project.ConcurrencyToken;
        project.UpdateDescription(ProjectDescription.CreateOrThrow("Someone else's save"), staleVersion);
        var currentVersion = project.ConcurrencyToken;

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.Rename(ProjectName.CreateOrThrow("Garden 2027"), staleVersion));

        // Assert
        Assert.Equal(Project.ChangedErrorCode, exception.Code?.Key);
        Assert.Equal(ProjectName.CreateOrThrow("Garden"), project.Name);
        Assert.Equal(currentVersion, project.ConcurrencyToken);
    }

    [Fact]
    public void UpdateDescription_sets_the_description_and_a_new_version()
    {
        // Arrange
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), Creator);
        var version = project.ConcurrencyToken;

        // Act
        project.UpdateDescription(ProjectDescription.CreateOrThrow("# Plan"), version);

        // Assert
        Assert.Equal("# Plan", project.Description.Value);
        Assert.NotEqual(version, project.ConcurrencyToken);
    }

    [Fact]
    public void UpdateDescription_rejects_a_stale_version_and_changes_nothing()
    {
        // Arrange
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), Creator);
        var staleVersion = project.ConcurrencyToken;
        project.Rename(ProjectName.CreateOrThrow("Garden 2027"), staleVersion);
        var currentVersion = project.ConcurrencyToken;

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.UpdateDescription(ProjectDescription.CreateOrThrow("# Plan"), staleVersion));

        // Assert
        Assert.Equal(Project.ChangedErrorCode, exception.Code?.Key);
        Assert.Equal(ProjectDescription.Empty, project.Description);
        Assert.Equal(currentVersion, project.ConcurrencyToken);
    }

    [Fact]
    public void UpdateDescription_accepts_the_empty_description()
    {
        // Arrange
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), Creator);
        project.UpdateDescription(ProjectDescription.CreateOrThrow("# Plan"), project.ConcurrencyToken);

        // Act
        project.UpdateDescription(ProjectDescription.Empty, project.ConcurrencyToken);

        // Assert
        Assert.Equal(string.Empty, project.Description.Value);
    }

    [Fact]
    public void AddMember_adds_the_user_and_sets_a_new_version()
    {
        // Arrange
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), Creator);
        var version = project.ConcurrencyToken;

        // Act
        project.AddMember(OtherUser);

        // Assert
        Assert.Equal([Creator, OtherUser], project.Members.Select(e => e.UserId));
        Assert.NotEqual(version, project.ConcurrencyToken);
    }

    [Fact]
    public void AddMember_rejects_a_user_who_already_is_a_member()
    {
        // Arrange
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), Creator);

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.AddMember(Creator));

        // Assert
        Assert.Equal(Project.MemberAlreadyAddedErrorCode, exception.Code?.Key);
        Assert.Single(project.Members);
    }

    [Fact]
    public void AddMember_rejects_a_missing_user()
    {
        // Arrange
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), Creator);

        // Act & Assert
        Assert.Throws<ArgumentException>(() => project.AddMember(Guid.Empty));
        Assert.Single(project.Members);
    }

    [Fact]
    public void IsMember_tells_members_from_other_users()
    {
        // Arrange
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), Creator);

        // Act & Assert
        Assert.True(project.IsMember(Creator));
        Assert.False(project.IsMember(OtherUser));
    }
}
