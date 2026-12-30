using Drozdimate.Domain.Projects.Risks;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Risks;

public class RiskResponseNoteTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void Create_returns_the_empty_note_for_no_text(string? value)
    {
        // Act
        var note = RiskResponseNote.CreateOrThrow(value);

        // Assert
        Assert.Equal(RiskResponseNote.Empty, note);
        Assert.Equal(string.Empty, note.Value);
    }

    [Theory]
    [InlineData("\n\nFirst paragraph.\n\nSecond paragraph.\n\n")]
    [InlineData("   indented\n\ttab")]
    [InlineData("   ")]
    [InlineData("Line one\r\nLine two\vLine three")]
    [InlineData("<script>alert(1)</script>")]
    public void Create_keeps_the_note_exactly(string value)
    {
        // Act
        var note = RiskResponseNote.CreateOrThrow(value);

        // Assert
        Assert.Equal(value, note.Value);
    }

    [Fact]
    public void Create_accepts_a_note_at_the_maximum_length()
    {
        // Act
        var note = RiskResponseNote.CreateOrThrow(new string('d', RiskResponseNote.ValueMaxLength));

        // Assert
        Assert.Equal(5_000, note.Value.Length);
    }

    [Fact]
    public void Create_rejects_a_too_long_note_and_counts_spaces()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => RiskResponseNote.CreateOrThrow(new string(' ', RiskResponseNote.ValueMaxLength + 1)));

        // Assert
        Assert.Equal(RiskResponseNote.TooLongErrorCode, exception.Code?.Key);
        Assert.Equal(["The note about a response cannot be longer than 5,000 characters."], exception.DetailsDictionary[nameof(ProjectRisk.ResponseNote)]);
    }

    [Fact]
    public void Equality_compares_the_exact_text()
    {
        // Arrange
        var a = RiskResponseNote.CreateOrThrow("Agreed on Monday.");
        var b = RiskResponseNote.CreateOrThrow("Agreed on Monday.");
        var c = RiskResponseNote.CreateOrThrow("Agreed on Monday. ");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
