using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Risks;

/// <summary>
/// Deletes a risk of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="RiskId">The risk id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <returns>What <see cref="RestoreProjectRiskCommand"/> needs to undo it.</returns>
public record DeleteProjectRiskCommand(Guid ProjectId, Guid RiskId, Guid UserId, Guid IdempotencyKey)
    : ICommand<DeletedProjectRiskModel>, IValidatedMessage<DeleteProjectRiskCommand>, IIdRequest<Guid>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<DeleteProjectRiskCommand> Validator
        => new RequestIdValidator<DeleteProjectRiskCommand, Guid>();
}

/// <summary>
/// Handles <see cref="DeleteProjectRiskCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class DeleteProjectRiskCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<DeleteProjectRiskCommand, DeletedProjectRiskModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such risk.</exception>
    /// <exception cref="BusinessConflictException">Not stored, because others kept changing the risks at the same moment.</exception>
    public Task<DeletedProjectRiskModel> HandleAsync(DeleteProjectRiskCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(DeleteProjectRiskCommand), new { command.ProjectId, command.RiskId });
        return ProjectLoading.ChangeRisksAsync(
            context,
            keys,
            command.ProjectId,
            ProjectLists.None,
            call,
            project => ProjectRiskMapping.ToModel(project.RemoveRisk(command.RiskId)),
            cancellationToken);
    }
}
