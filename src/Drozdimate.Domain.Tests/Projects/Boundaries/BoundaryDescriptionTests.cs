using Drozdimate.Domain.Projects.Boundaries;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

public class BoundaryDescriptionTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void Create_returns_the_empty_description_for_no_text(string? value)
    {
        // Act
        var description = BoundaryDescription.CreateOrThrow(value);

        // Assert
        Assert.Equal(BoundaryDescription.Empty, description);
        Assert.Equal(string.Empty, description.Value);
    }

    [Theory]
    [InlineData("\n\nFirst paragraph.\n\nSecond paragraph.\n\n")]
    [InlineData("   indented\n\ttab")]
    [InlineData("   ")]
    [InlineData("Line one\r\nLine two\vLine three")]
    [InlineData("<script>alert(1)</script>")]
    public void Create_keeps_the_description_exactly(string value)
    {
        // Act
        var description = BoundaryDescription.CreateOrThrow(value);

        // Assert
        Assert.Equal(value, description.Value);
    }

    [Fact]
    public void Create_accepts_a_description_at_the_maximum_length()
    {
        // Act
        var description = BoundaryDescription.CreateOrThrow(new string('d', BoundaryDescription.ValueMaxLength));

        // Assert
        Assert.Equal(5_000, description.Value.Length);
    }

    [Fact]
    public void Create_rejects_a_too_long_description_and_counts_spaces()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => BoundaryDescription.CreateOrThrow(new string(' ', BoundaryDescription.ValueMaxLength + 1)));

        // Assert
        Assert.Equal(BoundaryDescription.TooLongErrorCode, exception.Code?.Key);
        Assert.Equal(["The description of a boundary cannot be longer than 5,000 characters."], exception.DetailsDictionary[nameof(ProjectBoundary.Description)]);
    }

    [Fact]
    public void Equality_compares_the_exact_text()
    {
        // Arrange
        var a = BoundaryDescription.CreateOrThrow("Agreed on Monday.");
        var b = BoundaryDescription.CreateOrThrow("Agreed on Monday.");
        var c = BoundaryDescription.CreateOrThrow("Agreed on Monday. ");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
