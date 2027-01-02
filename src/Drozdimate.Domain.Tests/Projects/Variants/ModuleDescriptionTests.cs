using Drozdimate.Domain.Projects.Variants;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class ModuleDescriptionTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void Create_returns_the_empty_description_for_no_text(string? value)
    {
        // Act
        var description = ModuleDescription.CreateOrThrow(value);

        // Assert
        Assert.Equal(ModuleDescription.Empty, description);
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
        var description = ModuleDescription.CreateOrThrow(value);

        // Assert
        Assert.Equal(value, description.Value);
    }

    [Fact]
    public void Create_accepts_a_description_at_the_maximum_length()
    {
        // Act
        var description = ModuleDescription.CreateOrThrow(new string('d', ModuleDescription.ValueMaxLength));

        // Assert
        Assert.Equal(1_000, description.Value.Length);
    }

    [Fact]
    public void Create_rejects_a_too_long_description_and_counts_spaces()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ModuleDescription.CreateOrThrow(new string(' ', ModuleDescription.ValueMaxLength + 1)));

        // Assert
        Assert.Equal(ModuleDescription.TooLongErrorCode, exception.Code?.Key);
        Assert.Equal(["The description of a module cannot be longer than 1,000 characters."], exception.DetailsDictionary[nameof(ProjectModule.Description)]);
    }

    [Fact]
    public void Equality_compares_the_exact_text()
    {
        // Arrange
        var a = ModuleDescription.CreateOrThrow("Agreed on Monday.");
        var b = ModuleDescription.CreateOrThrow("Agreed on Monday.");
        var c = ModuleDescription.CreateOrThrow("Agreed on Monday. ");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
