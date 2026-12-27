using Drozdimate.Domain.Projects.Boundaries;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

public class BoundaryTextTests
{
    [Theory]
    [InlineData("Must run in Azure.", "Must run in Azure.")]
    [InlineData("  Must run in Azure. \t", "Must run in Azure.")]
    [InlineData("\r\nMust run in Azure.\n", "Must run in Azure.")]
    [InlineData("Překlady dodá klient 要件 🧪", "Překlady dodá klient 要件 🧪")]
    [InlineData("# <b>Constraints</b>", "# <b>Constraints</b>")]
    [InlineData("- 1. Azure", "- 1. Azure")]
    public void Create_accepts_a_text_and_trims_it(string value, string expected)
    {
        // Act
        var text = BoundaryText.CreateOrThrow(value);

        // Assert
        Assert.Equal(expected, text.Value);
    }

    [Theory]
    [InlineData("\n")]
    [InlineData("\r")]
    [InlineData("\r\n")]
    [InlineData("\v")]
    [InlineData("\f")]
    [InlineData("\u0085")]
    [InlineData("\u2028")]
    [InlineData("\u2029")]
    public void Create_replaces_every_kind_of_line_break_by_one_space(string lineBreak)
    {
        // Act
        var text = BoundaryText.CreateOrThrow($"Must run{lineBreak}in Azure.");

        // Assert
        Assert.Equal("Must run in Azure.", text.Value);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\r\n\t\v")]
    public void Create_rejects_an_empty_text(string? value)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => BoundaryText.CreateOrThrow(value));

        // Assert
        Assert.Equal(BoundaryText.EmptyErrorCode, exception.Code?.Key);
        Assert.Equal(["The text of a boundary cannot be empty."], exception.DetailsDictionary[nameof(ProjectBoundary.Text)]);
    }

    [Fact]
    public void Create_accepts_a_text_at_the_maximum_length_after_trimming()
    {
        // Act
        var text = BoundaryText.CreateOrThrow("\n " + new string('t', BoundaryText.ValueMaxLength) + " \n");

        // Assert
        Assert.Equal(500, text.Value.Length);
    }

    [Fact]
    public void Create_rejects_a_too_long_text_and_counts_an_emoji_as_two_characters()
    {
        // Arrange: one code unit short of the limit, then an emoji of two
        var value = new string('t', BoundaryText.ValueMaxLength - 1) + "🌱";

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => BoundaryText.CreateOrThrow(value));

        // Assert
        Assert.Equal(BoundaryText.TooLongErrorCode, exception.Code?.Key);
        Assert.Equal(["The text of a boundary cannot be longer than 500 characters."], exception.DetailsDictionary[nameof(ProjectBoundary.Text)]);
    }

    [Fact]
    public void Equality_compares_the_trimmed_value_case_sensitively()
    {
        // Arrange
        var a = BoundaryText.CreateOrThrow("Azure");
        var b = BoundaryText.CreateOrThrow(" Azure ");
        var c = BoundaryText.CreateOrThrow("azure");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
