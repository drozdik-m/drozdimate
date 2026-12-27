using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Boundaries;

/// <summary>
/// Moves a boundary within its type or into another one, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="BoundaryId">The boundary id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The moved boundary.</returns>
public record MoveProjectBoundaryCommand(Guid ProjectId, Guid BoundaryId, Guid UserId, Guid IdempotencyKey, MoveProjectBoundaryRequest Data)
    : ICommand<ProjectBoundaryModel>, IValidatedMessage<MoveProjectBoundaryCommand>, IIdRequest<Guid>, IDataRequest<MoveProjectBoundaryRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<MoveProjectBoundaryCommand> Validator
        => new RequestIdDataValidator<MoveProjectBoundaryCommand, Guid, MoveProjectBoundaryRequest, MoveProjectBoundaryRequestValidator>();
}

/// <summary>
/// Handles <see cref="MoveProjectBoundaryCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class MoveProjectBoundaryCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<MoveProjectBoundaryCommand, ProjectBoundaryModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such boundary.</exception>
    /// <exception cref="BusinessConflictException">The neighbor is not in that type, or others kept changing the boundaries at the same moment.</exception>
    public Task<ProjectBoundaryModel> HandleAsync(MoveProjectBoundaryCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(MoveProjectBoundaryCommand), new { command.ProjectId, command.BoundaryId, command.Data });
        return ProjectLoading.ChangeBoundariesAsync(
            context,
            keys,
            command.ProjectId,
            call,
            project => ProjectBoundaryMapping.ToModel(project.MoveBoundary(command.BoundaryId, BoundaryType.FromStructEnum(command.Data.Type), command.Data.AfterBoundaryId)),
            cancellationToken);
    }
}
