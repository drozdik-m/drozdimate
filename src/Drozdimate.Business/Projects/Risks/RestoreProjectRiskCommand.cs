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
/// Undoes a delete of a risk, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The new risk, and which of its links are gone.</returns>
public record RestoreProjectRiskCommand(Guid ProjectId, Guid UserId, Guid IdempotencyKey, RestoreProjectRiskRequest Data)
    : ICommand<RestoredProjectRiskModel>, IValidatedMessage<RestoreProjectRiskCommand>, IIdRequest<Guid>, IDataRequest<RestoreProjectRiskRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<RestoreProjectRiskCommand> Validator
        => new RequestIdDataValidator<RestoreProjectRiskCommand, Guid, RestoreProjectRiskRequest, RestoreProjectRiskRequestValidator>();
}

/// <summary>
/// Handles <see cref="RestoreProjectRiskCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class RestoreProjectRiskCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<RestoreProjectRiskCommand, RestoredProjectRiskModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">The copy is not valid, or the project would have too many risks.</exception>
    /// <exception cref="BusinessConflictException">Not stored, because others kept changing the risks at the same moment.</exception>
    public Task<RestoredProjectRiskModel> HandleAsync(RestoreProjectRiskCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(RestoreProjectRiskCommand), new { command.ProjectId, command.Data });
        return ProjectLoading.ChangeRisksAsync(
            context,
            keys,
            command.ProjectId,
            ProjectLists.WorkItems | ProjectLists.Boundaries,
            call,
            project =>
            {
                var restored = project.RestoreRisk(ProjectRiskMapping.ToDeletedRisk(command.Data));
                return new RestoredProjectRiskModel
                {
                    Risk = ProjectRiskMapping.ToModel(restored.Risk),
                    WorkItemRemoved = restored.WorkItemRemoved,
                    BoundaryRemoved = restored.BoundaryRemoved,
                };
            },
            cancellationToken);
    }
}
