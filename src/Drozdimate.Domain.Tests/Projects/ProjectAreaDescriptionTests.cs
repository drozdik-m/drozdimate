using Drozdimate.Domain.Projects;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects;

public class ProjectAreaDescriptionTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void Create_gives_the_empty_description_for_no_text(string? value)
    {
        // Act
        var description = ProjectAreaDescription.CreateOrThrow(value);

        // Assert
        Assert.Equal(ProjectAreaDescription.Empty, description);
        Assert.Equal(string.Empty, description.Value);
    }

    [Theory]
    [InlineData("Building the solution.")]
    [InlineData("  Leading and trailing spaces  ")]
    [InlineData("First line\nSecond line\r\n\r\nAfter a blank line\n")]
    [InlineData("<script>alert(1)</script>")]
    public void Create_stores_the_text_exactly(string value)
    {
        // Act
        var description = ProjectAreaDescription.CreateOrThrow(value);

        // Assert
        Assert.Equal(value, description.Value);
    }

    [Fact]
    public void Create_accepts_a_description_at_the_maximum_length()
    {
        // Act
        var description = ProjectAreaDescription.CreateOrThrow(new string('d', ProjectAreaDescription.ValueMaxLength));

        // Assert
        Assert.Equal(ProjectAreaDescription.ValueMaxLength, description.Value.Length);
    }

    [Fact]
    public void Create_rejects_a_too_long_description()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ProjectAreaDescription.CreateOrThrow(new string('d', ProjectAreaDescription.ValueMaxLength + 1)));

        // Assert
        Assert.Equal(ProjectAreaDescription.TooLongErrorCode, exception.Code?.Key);
        Assert.Equal([$"An area description cannot be longer than {ProjectAreaDescription.ValueMaxLength} characters."], exception.DetailsDictionary[nameof(ProjectArea.Description)]);
    }

    [Fact]
    public void Equality_compares_the_exact_text()
    {
        // Arrange
        var a = ProjectAreaDescription.CreateOrThrow("Design work");
        var b = ProjectAreaDescription.CreateOrThrow("Design work");
        var c = ProjectAreaDescription.CreateOrThrow("Design work ");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
