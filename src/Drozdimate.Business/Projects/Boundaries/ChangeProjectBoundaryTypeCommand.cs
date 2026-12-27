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
/// Makes a boundary the last one of another type, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="BoundaryId">The boundary id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The moved boundary.</returns>
public record ChangeProjectBoundaryTypeCommand(Guid ProjectId, Guid BoundaryId, Guid UserId, Guid IdempotencyKey, ChangeProjectBoundaryTypeRequest Data)
    : ICommand<ProjectBoundaryModel>, IValidatedMessage<ChangeProjectBoundaryTypeCommand>, IIdRequest<Guid>, IDataRequest<ChangeProjectBoundaryTypeRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<ChangeProjectBoundaryTypeCommand> Validator
        => new RequestIdDataValidator<ChangeProjectBoundaryTypeCommand, Guid, ChangeProjectBoundaryTypeRequest, ChangeProjectBoundaryTypeRequestValidator>();
}

/// <summary>
/// Handles <see cref="ChangeProjectBoundaryTypeCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class ChangeProjectBoundaryTypeCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<ChangeProjectBoundaryTypeCommand, ProjectBoundaryModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such boundary.</exception>
    /// <exception cref="BusinessConflictException">Not stored, because others kept changing the boundaries at the same moment.</exception>
    public Task<ProjectBoundaryModel> HandleAsync(ChangeProjectBoundaryTypeCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(ChangeProjectBoundaryTypeCommand), new { command.ProjectId, command.BoundaryId, command.Data });
        return ProjectLoading.ChangeBoundariesAsync(
            context,
            keys,
            command.ProjectId,
            call,
            project => ProjectBoundaryMapping.ToModel(project.ChangeBoundaryType(command.BoundaryId, BoundaryType.FromStructEnum(command.Data.Type))),
            cancellationToken);
    }
}
