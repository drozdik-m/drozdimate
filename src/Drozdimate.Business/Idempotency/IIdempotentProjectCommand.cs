namespace Drozdimate.Business.Idempotency;

/// <summary>
/// An <see cref="IIdempotentCommand"/> on a project. Only the project's members get a stored answer.
/// </summary>
public interface IIdempotentProjectCommand : IIdempotentCommand
{
    /// <summary>
    /// Gets the id of the project the command changes.
    /// </summary>
    Guid ProjectId { get; }
}
