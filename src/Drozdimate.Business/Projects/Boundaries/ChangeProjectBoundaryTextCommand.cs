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
/// Replaces the statement of a boundary of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="BoundaryId">The boundary id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The boundary, with its new version.</returns>
public record ChangeProjectBoundaryTextCommand(Guid ProjectId, Guid BoundaryId, Guid UserId, Guid IdempotencyKey, ChangeProjectBoundaryTextRequest Data)
    : ICommand<ProjectBoundaryModel>, IValidatedMessage<ChangeProjectBoundaryTextCommand>, IIdRequest<Guid>, IDataRequest<ChangeProjectBoundaryTextRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<ChangeProjectBoundaryTextCommand> Validator
        => new RequestIdDataValidator<ChangeProjectBoundaryTextCommand, Guid, ChangeProjectBoundaryTextRequest, ChangeProjectBoundaryTextRequestValidator>();
}

/// <summary>
/// Handles <see cref="ChangeProjectBoundaryTextCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class ChangeProjectBoundaryTextCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<ChangeProjectBoundaryTextCommand, ProjectBoundaryModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such boundary.</exception>
    /// <exception cref="BusinessRuleValidationException">The text breaks its rule.</exception>
    /// <exception cref="BusinessConflictException">The boundary changed since that version, or others kept changing the boundaries at the same moment.</exception>
    public Task<ProjectBoundaryModel> HandleAsync(ChangeProjectBoundaryTextCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(ChangeProjectBoundaryTextCommand), new { command.ProjectId, command.BoundaryId, command.Data });
        return ProjectLoading.ChangeBoundariesAsync(
            context,
            keys,
            command.ProjectId,
            call,
            project => ProjectBoundaryMapping.ToModel(project.ChangeBoundaryText(command.BoundaryId, BoundaryText.CreateOrThrow(command.Data.Text), command.Data.Version)),
            cancellationToken);
    }
}
