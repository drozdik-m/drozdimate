using Drozdimate.Domain.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

public class WorkItemNameTests
{
    [Theory]
    [InlineData("Login form", "Login form")]
    [InlineData("  Login form \t", "Login form")]
    [InlineData("Login\nform", "Login form")]
    [InlineData("Login\r\nform\n", "Login form")]
    [InlineData("Přihlášení 登录 🔑", "Přihlášení 登录 🔑")]
    [InlineData("<script>alert(1)</script>", "<script>alert(1)</script>")]
    public void Create_trims_the_name_and_puts_it_on_one_line(string value, string expected)
    {
        // Act
        var name = WorkItemName.CreateOrThrow(value);

        // Assert
        Assert.Equal(expected, name.Value);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\r\n\t")]
    public void Create_rejects_an_empty_name(string? value)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => WorkItemName.CreateOrThrow(value));

        // Assert
        Assert.Equal(WorkItemName.EmptyErrorCode, exception.Code?.Key);
        Assert.True(exception.DetailsDictionary.ContainsKey(nameof(ProjectWorkItem.Name)));
    }

    [Fact]
    public void Create_accepts_a_name_at_the_maximum_length_after_trimming()
    {
        // Act
        var name = WorkItemName.CreateOrThrow("  " + new string('n', WorkItemName.ValueMaxLength) + "  ");

        // Assert
        Assert.Equal(WorkItemName.ValueMaxLength, name.Value.Length);
    }

    [Fact]
    public void Create_rejects_a_too_long_name()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => WorkItemName.CreateOrThrow(new string('n', WorkItemName.ValueMaxLength + 1)));

        // Assert
        Assert.Equal(WorkItemName.TooLongErrorCode, exception.Code?.Key);
        Assert.True(exception.DetailsDictionary.ContainsKey(nameof(ProjectWorkItem.Name)));
    }

    [Fact]
    public void Equality_compares_the_trimmed_value_case_sensitively()
    {
        // Arrange
        var a = WorkItemName.CreateOrThrow("Login");
        var b = WorkItemName.CreateOrThrow(" Login ");
        var c = WorkItemName.CreateOrThrow("login");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
