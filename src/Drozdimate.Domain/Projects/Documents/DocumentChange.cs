using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Documents;

/// <summary>
/// When a document was changed and by whom.
/// </summary>
public sealed class DocumentChange : ValueObject
{
    private DocumentChange(DateTimeOffset at, Guid userId)
    {
        At = at;
        UserId = userId;
    }

    /// <summary>
    /// Gets the time of the change.
    /// </summary>
    public DateTimeOffset At { get; }

    /// <summary>
    /// Gets the user record of the person who made it.
    /// </summary>
    public Guid UserId { get; }

    /// <summary>
    /// Creates a change.
    /// </summary>
    /// <param name="at">The time of the change.</param>
    /// <param name="userId">The user record of the person who made it.</param>
    /// <returns>The change.</returns>
    /// <exception cref="ArgumentException">The user is empty.</exception>
    public static DocumentChange Create(DateTimeOffset at, Guid userId)
        => userId != Guid.Empty
            ? new DocumentChange(at, userId)
            : throw new ArgumentException("A change needs the user who made it.", nameof(userId));

    /// <inheritdoc />
    protected override IEnumerable<object?> GetEqualityComponents()
    {
        yield return At;
        yield return UserId;
    }
}
