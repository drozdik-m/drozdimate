using Drozdimate.Domain.Projects;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects;

public class ProjectDescriptionTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void Create_returns_the_empty_description_for_no_text(string? value)
    {
        // Act
        var description = ProjectDescription.CreateOrThrow(value);

        // Assert
        Assert.Equal(ProjectDescription.Empty, description);
        Assert.Equal(string.Empty, description.Value);
    }

    [Theory]
    [InlineData("\n\n# Plan\n\n- beds\n- paths\n\n")]
    [InlineData("   indented code\n\ttab")]
    [InlineData("   ")]
    [InlineData("<script>alert(1)</script>")]
    [InlineData("Line one\r\nLine two")]
    public void Create_keeps_the_text_exactly(string value)
    {
        // Act
        var description = ProjectDescription.CreateOrThrow(value);

        // Assert
        Assert.Equal(value, description.Value);
    }

    [Fact]
    public void Create_accepts_a_description_at_the_maximum_length()
    {
        // Act
        var description = ProjectDescription.CreateOrThrow(new string('d', ProjectDescription.ValueMaxLength));

        // Assert
        Assert.Equal(ProjectDescription.ValueMaxLength, description.Value.Length);
    }

    [Fact]
    public void Create_rejects_a_too_long_description()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ProjectDescription.CreateOrThrow(new string('d', ProjectDescription.ValueMaxLength + 1)));

        // Assert
        Assert.Equal(ProjectDescription.TooLongErrorCode, exception.Code?.Key);
        Assert.Equal([$"A project description cannot be longer than {ProjectDescription.ValueMaxLength} characters."], exception.DetailsDictionary[nameof(Project.Description)]);
    }

    [Fact]
    public void Create_counts_an_emoji_as_two_characters()
    {
        // Arrange: one code unit short of the limit, then an emoji of two
        var value = new string('d', ProjectDescription.ValueMaxLength - 1) + "🌱";

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ProjectDescription.CreateOrThrow(value));

        // Assert
        Assert.Equal(ProjectDescription.TooLongErrorCode, exception.Code?.Key);
    }

    [Fact]
    public void Equality_compares_the_exact_text()
    {
        // Arrange
        var a = ProjectDescription.CreateOrThrow("# Plan");
        var b = ProjectDescription.CreateOrThrow("# Plan");
        var c = ProjectDescription.CreateOrThrow("# Plan ");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
