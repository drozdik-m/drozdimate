using Drozdimate.Infrastructure.Configurations.Projects;
using Drozdimate.Infrastructure.Databases;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Errors;

/// <summary>
/// Recognising a broken foreign key by its name (R-05 of feature 012).
/// </summary>
public sealed class SqlForeignKeyViolationTests
{
    private const string OtherConstraint = "CK_ProjectRisk_Text";

    [Theory]
    [InlineData(ProjectRiskConfiguration.WorkItemForeignKeyName, ProjectRiskConfiguration.WorkItemForeignKeyName, true)]
    [InlineData(ProjectRiskConfiguration.BoundaryForeignKeyName, ProjectRiskConfiguration.BoundaryForeignKeyName, true)]
    [InlineData(ProjectRiskConfiguration.WorkItemForeignKeyName, ProjectRiskConfiguration.BoundaryForeignKeyName, false)]
    [InlineData(OtherConstraint, ProjectRiskConfiguration.WorkItemForeignKeyName, false)]
    public void The_name_of_the_constraint_decides(string broken, string asked, bool expected)
    {
        // Arrange
        var exception = Update(547, $"The DELETE statement conflicted with the REFERENCE constraint \"{broken}\".");

        // Act
        var isViolation = SqlForeignKeyViolation.IsViolation(exception, asked);

        // Assert
        Assert.Equal(expected, isViolation);
    }

    [Fact]
    public void Another_error_that_names_the_constraint_is_no_violation()
    {
        // Arrange
        var exception = Update(2627, $"Violation of \"{ProjectRiskConfiguration.WorkItemForeignKeyName}\".");

        // Act
        var isViolation = SqlForeignKeyViolation.IsViolation(exception, ProjectRiskConfiguration.WorkItemForeignKeyName);

        // Assert
        Assert.False(isViolation);
    }

    [Fact]
    public void A_failed_save_without_an_error_of_the_server_is_no_violation()
    {
        // Arrange
        var exception = new DbUpdateException("Failed.", new InvalidOperationException(ProjectRiskConfiguration.WorkItemForeignKeyName));

        // Act
        var isViolation = SqlForeignKeyViolation.IsViolation(exception, ProjectRiskConfiguration.WorkItemForeignKeyName);

        // Assert
        Assert.False(isViolation);
    }

    private static DbUpdateException Update(int number, string message)
        => new("Failed.", SqlExceptions.WithNumber(number, errorClass: 16, message));
}
