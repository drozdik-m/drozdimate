using Drozdimate.Domain.Projects.Documents;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Documents;

public class ProjectDocumentOriginTests
{
    [Theory]
    [InlineData(null, "")]
    [InlineData("", "")]
    [InlineData(" \r\n ", "")]
    [InlineData("  E-mail from the client, 12 March ", "E-mail from the client, 12 March")]
    [InlineData("https://example.com/brief.docx", "https://example.com/brief.docx")]
    [InlineData("javascript:alert(1)", "javascript:alert(1)")]
    public void Create_accepts_any_line_of_text_and_trims_it(string? value, string expected)
    {
        // Act
        var origin = ProjectDocumentOrigin.CreateOrThrow(value);

        // Assert
        Assert.Equal(expected, origin.Value);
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
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ProjectDocumentOrigin.CreateOrThrow($"E-mail{lineBreak}12 March"));

        // Assert
        Assert.Equal(ProjectDocumentOrigin.NotOneLineErrorCode, exception.Code?.Key);
        Assert.Equal(["An origin must be on one line."], exception.DetailsDictionary[nameof(ProjectDocument.Origin)]);
    }

    [Fact]
    public void Create_accepts_an_origin_at_the_maximum_length_after_trimming()
    {
        // Act
        var origin = ProjectDocumentOrigin.CreateOrThrow(" " + new string('o', ProjectDocumentOrigin.ValueMaxLength) + " ");

        // Assert
        Assert.Equal(ProjectDocumentOrigin.ValueMaxLength, origin.Value.Length);
    }

    [Fact]
    public void Create_rejects_a_too_long_origin()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ProjectDocumentOrigin.CreateOrThrow(new string('o', ProjectDocumentOrigin.ValueMaxLength + 1)));

        // Assert
        Assert.Equal(ProjectDocumentOrigin.TooLongErrorCode, exception.Code?.Key);
        Assert.Equal(["An origin cannot be longer than 1,000 characters."], exception.DetailsDictionary[nameof(ProjectDocument.Origin)]);
    }

    [Fact]
    public void Equality_compares_the_trimmed_value()
    {
        // Arrange
        var a = ProjectDocumentOrigin.CreateOrThrow("E-mail");
        var b = ProjectDocumentOrigin.CreateOrThrow(" E-mail ");
        var c = ProjectDocumentOrigin.CreateOrThrow("e-mail");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
