using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Boundaries;

/// <summary>
/// Deletes a boundary of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="BoundaryId">The boundary id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <returns>What <see cref="RestoreProjectBoundaryCommand"/> needs to undo it.</returns>
public record DeleteProjectBoundaryCommand(Guid ProjectId, Guid BoundaryId, Guid UserId, Guid IdempotencyKey)
    : ICommand<DeletedProjectBoundaryModel>, IValidatedMessage<DeleteProjectBoundaryCommand>, IIdRequest<Guid>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<DeleteProjectBoundaryCommand> Validator
        => new RequestIdValidator<DeleteProjectBoundaryCommand, Guid>();
}

/// <summary>
/// Handles <see cref="DeleteProjectBoundaryCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class DeleteProjectBoundaryCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<DeleteProjectBoundaryCommand, DeletedProjectBoundaryModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such boundary.</exception>
    /// <exception cref="BusinessConflictException">Not stored, because others kept changing the boundaries at the same moment.</exception>
    public Task<DeletedProjectBoundaryModel> HandleAsync(DeleteProjectBoundaryCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(DeleteProjectBoundaryCommand), new { command.ProjectId, command.BoundaryId });
        return ProjectLoading.ChangeBoundariesWithRisksAsync(
            context,
            keys,
            command.ProjectId,
            ProjectLists.None,
            call,
            project => ProjectBoundaryMapping.ToModel(project.RemoveBoundary(command.BoundaryId)),
            cancellationToken);
    }
}
