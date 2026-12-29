namespace Drozdimate.Business.Idempotency;

/// <summary>
/// A command that must take effect once, however often it is sent.
/// </summary>
/// <remarks>
/// <see cref="IdempotencyPipeline{TCommand, TOutput}"/> does the work; the handler knows nothing about it.
/// A command on a project is an <see cref="IIdempotentProjectCommand"/>.
/// </remarks>
public interface IIdempotentCommand
{
    /// <summary>
    /// Gets the record id of the person sending the command. Keys of different people never meet.
    /// </summary>
    Guid UserId { get; }

    /// <summary>
    /// Gets the key the person's browser created for the action.
    /// </summary>
    Guid IdempotencyKey { get; }

    /// <summary>
    /// Gets everything that decides what the command does: the ids from the address and the body.
    /// </summary>
    /// <remarks>
    /// Its JSON tells a repeat from another request using the same key. Stored keys stop matching when the names or their order change.
    /// </remarks>
    object Content { get; }
}
