using Drozdimate.Domain.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

public class WorkItemDescriptionTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void Create_gives_the_empty_description_for_no_text(string? value)
    {
        // Act
        var description = WorkItemDescription.CreateOrThrow(value);

        // Assert
        Assert.Equal(WorkItemDescription.Empty, description);
        Assert.Equal(string.Empty, description.Value);
    }

    [Theory]
    [InlineData("  Leading and trailing spaces  ")]
    [InlineData("First paragraph\r\n\r\nSecond paragraph\n")]
    public void Create_stores_the_text_exactly(string value)
    {
        // Act
        var description = WorkItemDescription.CreateOrThrow(value);

        // Assert
        Assert.Equal(value, description.Value);
    }

    [Fact]
    public void Create_accepts_a_description_at_the_maximum_length()
    {
        // Act
        var description = WorkItemDescription.CreateOrThrow(new string('d', WorkItemDescription.ValueMaxLength));

        // Assert
        Assert.Equal(WorkItemDescription.ValueMaxLength, description.Value.Length);
    }

    [Fact]
    public void Create_rejects_a_too_long_description()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => WorkItemDescription.CreateOrThrow(new string('d', WorkItemDescription.ValueMaxLength + 1)));

        // Assert
        Assert.Equal(WorkItemDescription.TooLongErrorCode, exception.Code?.Key);
        Assert.Equal(["A work item description cannot be longer than 5,000 characters."], exception.DetailsDictionary[nameof(ProjectWorkItem.Description)]);
    }

    [Fact]
    public void Equality_compares_the_exact_text()
    {
        // Arrange
        var a = WorkItemDescription.CreateOrThrow("Two fields");
        var b = WorkItemDescription.CreateOrThrow("Two fields");
        var c = WorkItemDescription.CreateOrThrow("Two fields ");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
