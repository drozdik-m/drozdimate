using Drozdimate.Domain.Projects.Variants;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class ModuleNameTests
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
        var name = ModuleName.CreateOrThrow(value);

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
        var name = ModuleName.CreateOrThrow($"Online{lineBreak}payments");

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
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ModuleName.CreateOrThrow(value));

        // Assert
        Assert.Equal(ModuleName.EmptyErrorCode, exception.Code?.Key);
        Assert.Equal(["The name of a module cannot be empty."], exception.DetailsDictionary[nameof(ProjectModule.Name)]);
    }

    [Fact]
    public void Create_accepts_a_name_of_one_character_and_of_the_maximum_length_after_trimming()
    {
        // Act
        var shortest = ModuleName.CreateOrThrow("n");
        var longest = ModuleName.CreateOrThrow("  " + new string('n', ModuleName.ValueMaxLength) + "  ");

        // Assert
        Assert.Equal((1, 60), (shortest.Value.Length, longest.Value.Length));
    }

    [Fact]
    public void Create_rejects_a_too_long_name_and_counts_an_emoji_as_two_characters()
    {
        // Arrange: one code unit short of the limit, then an emoji of two
        var value = new string('n', ModuleName.ValueMaxLength - 1) + "🌱";

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ModuleName.CreateOrThrow(value));

        // Assert
        Assert.Equal(ModuleName.TooLongErrorCode, exception.Code?.Key);
        Assert.Equal(["The name of a module cannot be longer than 60 characters."], exception.DetailsDictionary[nameof(ProjectModule.Name)]);
    }

    [Fact]
    public void Equality_compares_the_trimmed_value_case_sensitively()
    {
        // Arrange
        var a = ModuleName.CreateOrThrow("Payments");
        var b = ModuleName.CreateOrThrow(" Payments ");
        var c = ModuleName.CreateOrThrow("payments");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
