namespace Drozdimate.Infrastructure.Idempotency;

/// <summary>
/// The stored answer of one change, found again by the person and the key they sent with it.
/// </summary>
/// <remarks>
/// It is saved together with the change, so either both exist or neither does.
/// A person whose answer got lost repeats the request with the same key and gets this answer; the change does not happen twice.
/// It is not part of the domain, and it knows nothing about the change it belongs to.
/// </remarks>
public class IdempotentRequest
{
    /// <summary>
    /// The longest <see cref="Operation"/>.
    /// </summary>
    public const int OperationMaxLength = 100;

    /// <summary>
    /// The length of <see cref="RequestHash"/>, a SHA-256, in bytes.
    /// </summary>
    public const int RequestHashLength = 32;

    /// <summary>
    /// Gets the id of the row.
    /// </summary>
    public Guid Id { get; init; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the record id of the person who sent the request.
    /// </summary>
    public required Guid UserId { get; init; }

    /// <summary>
    /// Gets the key the person's browser created for the action.
    /// </summary>
    public required Guid Key { get; init; }

    /// <summary>
    /// Gets the name of the requested operation.
    /// </summary>
    public required string Operation { get; init; }

    /// <summary>
    /// Gets the hash of the request's content, which tells a repeat from another request using the same key.
    /// </summary>
    public required byte[] RequestHash { get; init; }

    /// <summary>
    /// Gets the answer, as JSON.
    /// </summary>
    public required string Answer { get; init; }

    /// <summary>
    /// Gets when the change was stored.
    /// </summary>
    public required DateTimeOffset CreatedAt { get; init; }
}
