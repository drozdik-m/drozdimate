using Drozdimate.Domain.Users;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Users;

public class EmailAddressTests
{
    [Fact]
    public void Create_trims_and_lower_cases_the_address()
    {
        // Act
        var email = EmailAddress.CreateOrThrow("  Jan.Novak@Example.CZ ");

        // Assert
        Assert.Equal("jan.novak@example.cz", email.Value);
    }

    [Fact]
    public void Addresses_differing_only_in_case_are_equal()
    {
        // Act
        var upper = EmailAddress.CreateOrThrow("Jan@x.cz");
        var lower = EmailAddress.CreateOrThrow("jan@x.cz");

        // Assert
        Assert.Equal(lower, upper);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_rejects_a_missing_address(string? value)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => EmailAddress.CreateOrThrow(value));

        // Assert
        Assert.Equal(EmailAddress.InvalidErrorCode, exception.Code?.Key);
        Assert.Equal(["An e-mail address is required."], exception.DetailsDictionary[nameof(EmailAddress.Value)]);
    }

    [Theory]
    [InlineData("not-an-email")]
    [InlineData("jan@")]
    [InlineData("@example.cz")]
    public void Create_rejects_a_malformed_address(string value)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => EmailAddress.CreateOrThrow(value));

        // Assert
        Assert.Equal(EmailAddress.InvalidErrorCode, exception.Code?.Key);
        Assert.Equal(["The e-mail address is not valid."], exception.DetailsDictionary[nameof(EmailAddress.Value)]);
    }

    [Fact]
    public void Create_accepts_an_address_at_the_maximum_length()
    {
        // Arrange
        var value = LongAddress(EmailAddress.ValueMaxLength);

        // Act
        var email = EmailAddress.CreateOrThrow(value);

        // Assert
        Assert.Equal(EmailAddress.ValueMaxLength, email.Value.Length);
    }

    [Fact]
    public void Create_rejects_an_address_one_character_too_long()
    {
        // Arrange
        var value = LongAddress(EmailAddress.ValueMaxLength + 1);

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => EmailAddress.CreateOrThrow(value));

        // Assert
        Assert.Equal(EmailAddress.InvalidErrorCode, exception.Code?.Key);
        Assert.Equal([$"An e-mail address cannot be longer than {EmailAddress.ValueMaxLength} characters."], exception.DetailsDictionary[nameof(EmailAddress.Value)]);
    }

    [Fact]
    public void Equality_compares_the_normalised_value()
    {
        // Arrange
        var a = EmailAddress.CreateOrThrow("jan@x.cz");
        var b = EmailAddress.CreateOrThrow("JAN@x.cz");
        var c = EmailAddress.CreateOrThrow("eva@x.cz");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }

    private static string LongAddress(int length)
    {
        const string domain = "@example.cz";
        return new string('a', length - domain.Length) + domain;
    }
}
