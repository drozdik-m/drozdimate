using Drozdimate.Domain.Projects;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects;

public class ProjectAreaNameTests
{
    [Theory]
    [InlineData("Analysis")]
    [InlineData("Project management")]
    [InlineData("Analýza a návrh")]
    [InlineData("QA 🧪")]
    public void Create_accepts_a_name(string value)
    {
        // Act
        var name = ProjectAreaName.CreateOrThrow(value);

        // Assert
        Assert.Equal(value, name.Value);
    }

    [Fact]
    public void Create_trims_the_name()
    {
        // Act
        var name = ProjectAreaName.CreateOrThrow("  Design \t");

        // Assert
        Assert.Equal("Design", name.Value);
    }

    [Fact]
    public void Create_accepts_a_name_at_the_maximum_length_after_trimming()
    {
        // Arrange
        var value = "  " + new string('n', ProjectAreaName.ValueMaxLength) + "  ";

        // Act
        var name = ProjectAreaName.CreateOrThrow(value);

        // Assert
        Assert.Equal(ProjectAreaName.ValueMaxLength, name.Value.Length);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\t\n")]
    public void Create_rejects_an_empty_name(string? value)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ProjectAreaName.CreateOrThrow(value));

        // Assert
        Assert.Equal(ProjectAreaName.EmptyErrorCode, exception.Code?.Key);
        Assert.Equal(["An area name cannot be empty."], exception.DetailsDictionary[nameof(ProjectArea.Name)]);
    }

    [Fact]
    public void Create_rejects_a_too_long_name()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ProjectAreaName.CreateOrThrow(new string('n', ProjectAreaName.ValueMaxLength + 1)));

        // Assert
        Assert.Equal(ProjectAreaName.TooLongErrorCode, exception.Code?.Key);
        Assert.Equal([$"An area name cannot be longer than {ProjectAreaName.ValueMaxLength} characters."], exception.DetailsDictionary[nameof(ProjectArea.Name)]);
    }

    [Fact]
    public void Create_counts_an_emoji_as_two_characters()
    {
        // Arrange: 99 letters and one emoji are 101 UTF-16 code units
        var value = new string('n', ProjectAreaName.ValueMaxLength - 1) + "🧪";

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ProjectAreaName.CreateOrThrow(value));

        // Assert
        Assert.Equal(ProjectAreaName.TooLongErrorCode, exception.Code?.Key);
    }

    [Fact]
    public void Equality_compares_the_trimmed_value_case_sensitively()
    {
        // Arrange
        var a = ProjectAreaName.CreateOrThrow("Design");
        var b = ProjectAreaName.CreateOrThrow(" Design ");
        var c = ProjectAreaName.CreateOrThrow("design");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
