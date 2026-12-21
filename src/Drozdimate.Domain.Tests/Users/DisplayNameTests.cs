using Drozdimate.Domain.Users;
using MartinDrozdik.DDD.Errors.WellKnown;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Users;

public class DisplayNameTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void CreateOptional_returns_no_name_for_missing_input(string? value)
    {
        // Act
        var name = DisplayName.CreateOptional(value);

        // Assert
        Assert.Null(name);
    }

    [Fact]
    public void CreateOptional_trims_the_name()
    {
        // Act
        var name = DisplayName.CreateOptional("  Jana Nováková ");

        // Assert
        Assert.NotNull(name);
        Assert.Equal("Jana Nováková", name.Value);
    }

    [Fact]
    public void CreateOptional_cuts_an_over_long_name_to_the_maximum_length()
    {
        // Arrange
        var value = new string('n', DisplayName.ValueMaxLength + 50);

        // Act
        var name = DisplayName.CreateOptional(value);

        // Assert
        Assert.NotNull(name);
        Assert.Equal(DisplayName.ValueMaxLength, name.Value.Length);
    }

    [Fact]
    public void CreateOptional_does_not_split_a_surrogate_pair_when_cutting()
    {
        // Arrange: an emoji (two UTF-16 units) straddles the cut
        var value = new string('n', DisplayName.ValueMaxLength - 1) + "😀" + "tail";

        // Act
        var name = DisplayName.CreateOptional(value);

        // Assert
        Assert.NotNull(name);
        Assert.Equal(DisplayName.ValueMaxLength - 1, name.Value.Length);
        Assert.False(char.IsHighSurrogate(name.Value[^1]));
    }

    [Fact]
    public void Create_accepts_a_name_at_the_maximum_length()
    {
        // Act
        var name = DisplayName.CreateOrThrow(new string('n', DisplayName.ValueMaxLength));

        // Assert
        Assert.Equal(DisplayName.ValueMaxLength, name.Value.Length);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_rejects_an_empty_name(string value)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => DisplayName.CreateOrThrow(value));

        // Assert
        Assert.Equal(ErrorCodes.InvalidObject.Key, exception.Code?.Key);
        Assert.Equal(["A display name cannot be empty."], exception.DetailsDictionary[nameof(DisplayName.Value)]);
    }

    [Fact]
    public void Create_rejects_a_too_long_name()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => DisplayName.CreateOrThrow(new string('n', DisplayName.ValueMaxLength + 1)));

        // Assert
        Assert.Equal(ErrorCodes.InvalidObject.Key, exception.Code?.Key);
        Assert.Equal([$"A display name cannot be longer than {DisplayName.ValueMaxLength} characters."], exception.DetailsDictionary[nameof(DisplayName.Value)]);
    }

    [Fact]
    public void Equality_compares_the_value()
    {
        // Arrange
        var a = DisplayName.CreateOrThrow("Jana");
        var b = DisplayName.CreateOrThrow(" Jana ");
        var c = DisplayName.CreateOrThrow("Eva");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
