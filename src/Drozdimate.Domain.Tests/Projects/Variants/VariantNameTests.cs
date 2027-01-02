using Drozdimate.Domain.Projects.Variants;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class VariantNameTests
{
    [Theory]
    [InlineData("Online payments", "Online payments")]
    [InlineData("  Online payments \t", "Online payments")]
    [InlineData("\r\nOnline payments\n", "Online payments")]
    [InlineData("Platby kartou 要件 🧪", "Platby kartou 要件 🧪")]
    [InlineData("<b>1.</b> # Payments", "<b>1.</b> # Payments")]
    public void Create_accepts_a_name_and_trims_it(string value, string expected)
    {
        // Act
        var name = VariantName.CreateOrThrow(value);

        // Assert
        Assert.Equal(expected, name.Value);
    }

    [Theory]
    [InlineData("\n")]
    [InlineData("\r\n")]
    [InlineData("\v")]
    [InlineData("\u2028")]
    public void Create_replaces_a_line_break_by_one_space(string lineBreak)
    {
        // Act
        var name = VariantName.CreateOrThrow($"Online{lineBreak}payments");

        // Assert
        Assert.Equal("Online payments", name.Value);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\r\n\t\v")]
    public void Create_rejects_an_empty_name(string? value)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => VariantName.CreateOrThrow(value));

        // Assert
        Assert.Equal(VariantName.EmptyErrorCode, exception.Code?.Key);
        Assert.Equal(["The name of a variant cannot be empty."], exception.DetailsDictionary[nameof(ProjectVariant.Name)]);
    }

    [Fact]
    public void Create_accepts_a_name_of_one_character_and_of_the_maximum_length_after_trimming()
    {
        // Act
        var shortest = VariantName.CreateOrThrow("n");
        var longest = VariantName.CreateOrThrow("  " + new string('n', VariantName.ValueMaxLength) + "  ");

        // Assert
        Assert.Equal((1, 60), (shortest.Value.Length, longest.Value.Length));
    }

    [Fact]
    public void Create_rejects_a_too_long_name_and_counts_an_emoji_as_two_characters()
    {
        // Arrange: one code unit short of the limit, then an emoji of two
        var value = new string('n', VariantName.ValueMaxLength - 1) + "🌱";

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => VariantName.CreateOrThrow(value));

        // Assert
        Assert.Equal(VariantName.TooLongErrorCode, exception.Code?.Key);
        Assert.Equal(["The name of a variant cannot be longer than 60 characters."], exception.DetailsDictionary[nameof(ProjectVariant.Name)]);
    }

    [Fact]
    public void Equality_compares_the_trimmed_value_case_sensitively()
    {
        // Arrange
        var a = VariantName.CreateOrThrow("Payments");
        var b = VariantName.CreateOrThrow(" Payments ");
        var c = VariantName.CreateOrThrow("payments");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
