using Drozdimate.Domain.Projects.Documents;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Documents;

public class ProjectDocumentTextTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void Create_returns_the_empty_text_for_no_text(string? value)
    {
        // Act
        var text = ProjectDocumentText.CreateOrThrow(value);

        // Assert
        Assert.Equal(ProjectDocumentText.Empty, text);
        Assert.Equal(string.Empty, text.Value);
    }

    [Theory]
    [InlineData("\n\n# Plan\n\n- beds\n- paths\n\n")]
    [InlineData("   indented code\n\ttab")]
    [InlineData("   ")]
    [InlineData("<script>alert(1)</script>")]
    [InlineData("Line one\r\nLine two")]
    public void Create_keeps_the_text_exactly(string value)
    {
        // Act
        var text = ProjectDocumentText.CreateOrThrow(value);

        // Assert
        Assert.Equal(value, text.Value);
    }

    [Fact]
    public void Create_accepts_a_text_at_the_maximum_length()
    {
        // Act
        var text = ProjectDocumentText.CreateOrThrow(new string('d', ProjectDocumentText.ValueMaxLength));

        // Assert
        Assert.Equal(ProjectDocumentText.ValueMaxLength, text.Value.Length);
    }

    [Fact]
    public void Create_rejects_a_too_long_text_and_counts_an_emoji_as_two_characters()
    {
        // Arrange: one code unit short of the limit, then an emoji of two
        var value = new string('d', ProjectDocumentText.ValueMaxLength - 1) + "🌱";

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ProjectDocumentText.CreateOrThrow(value));

        // Assert
        Assert.Equal(ProjectDocumentText.TooLongErrorCode, exception.Code?.Key);
        Assert.Equal([$"The content of a document cannot be longer than {ProjectDocumentText.ValueMaxLength} characters."], exception.DetailsDictionary[nameof(ProjectDocument.Content)]);
    }

    [Fact]
    public void Equality_compares_the_exact_text()
    {
        // Arrange
        var a = ProjectDocumentText.CreateOrThrow("# Plan");
        var b = ProjectDocumentText.CreateOrThrow("# Plan");
        var c = ProjectDocumentText.CreateOrThrow("# Plan ");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
