using Drozdimate.Domain.Projects.Documents;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Documents;

public class ProjectDocumentNameTests
{
    [Theory]
    [InlineData("Requirements v2", "Requirements v2")]
    [InlineData("  Requirements v2 \t", "Requirements v2")]
    [InlineData("\r\nRequirements v2\n", "Requirements v2")]
    [InlineData("Zadání 要件 🧪", "Zadání 要件 🧪")]
    [InlineData("<script>alert(1)</script>", "<script>alert(1)</script>")]
    public void Create_accepts_a_name_and_trims_it(string value, string expected)
    {
        // Act
        var name = ProjectDocumentName.CreateOrThrow(value);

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
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ProjectDocumentName.CreateOrThrow(value));

        // Assert
        Assert.Equal(ProjectDocumentName.EmptyErrorCode, exception.Code?.Key);
        Assert.Equal(["A document name cannot be empty."], exception.DetailsDictionary[nameof(ProjectDocument.Name)]);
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
    public void Create_rejects_every_kind_of_line_break_inside(string lineBreak)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ProjectDocumentName.CreateOrThrow($"Client{lineBreak}brief"));

        // Assert
        Assert.Equal(ProjectDocumentName.NotOneLineErrorCode, exception.Code?.Key);
        Assert.Equal(["A document name must be on one line."], exception.DetailsDictionary[nameof(ProjectDocument.Name)]);
    }

    [Fact]
    public void Create_accepts_a_name_at_the_maximum_length_after_trimming()
    {
        // Act
        var name = ProjectDocumentName.CreateOrThrow("  " + new string('n', ProjectDocumentName.ValueMaxLength) + "  ");

        // Assert
        Assert.Equal(ProjectDocumentName.ValueMaxLength, name.Value.Length);
    }

    [Fact]
    public void Create_rejects_a_too_long_name()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ProjectDocumentName.CreateOrThrow(new string('n', ProjectDocumentName.ValueMaxLength + 1)));

        // Assert
        Assert.Equal(ProjectDocumentName.TooLongErrorCode, exception.Code?.Key);
        Assert.True(exception.DetailsDictionary.ContainsKey(nameof(ProjectDocument.Name)));
    }

    [Fact]
    public void Equality_compares_the_trimmed_value_case_sensitively()
    {
        // Arrange
        var a = ProjectDocumentName.CreateOrThrow("Brief");
        var b = ProjectDocumentName.CreateOrThrow(" Brief ");
        var c = ProjectDocumentName.CreateOrThrow("brief");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
