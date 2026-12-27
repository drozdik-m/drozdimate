using Drozdimate.Domain.Projects.Documents;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Documents;

public class DocumentChangeTests
{
    [Fact]
    public void Create_keeps_the_time_and_the_user()
    {
        // Act
        var change = DocumentChange.Create(DocumentSamples.AddedAt, DocumentSamples.Author);

        // Assert
        Assert.Equal(DocumentSamples.AddedAt, change.At);
        Assert.Equal(DocumentSamples.Author, change.UserId);
    }

    [Fact]
    public void Create_rejects_an_empty_user()
    {
        // Act & Assert
        Assert.Throws<ArgumentException>(() => DocumentChange.Create(DocumentSamples.AddedAt, Guid.Empty));
    }

    [Fact]
    public void Equality_compares_the_time_and_the_user()
    {
        // Arrange
        var a = DocumentChange.Create(DocumentSamples.AddedAt, DocumentSamples.Author);
        var b = DocumentChange.Create(DocumentSamples.AddedAt, DocumentSamples.Author);
        var otherUser = DocumentChange.Create(DocumentSamples.AddedAt, DocumentSamples.Editor);
        var otherTime = DocumentChange.Create(DocumentSamples.ChangedAt, DocumentSamples.Author);

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, otherUser);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, otherTime);
    }
}
