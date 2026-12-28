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
/// Moves a risk of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="RiskId">The risk id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The moved risk.</returns>
public record MoveProjectRiskCommand(Guid ProjectId, Guid RiskId, Guid UserId, Guid IdempotencyKey, MoveProjectRiskRequest Data)
    : ICommand<ProjectRiskModel>, IValidatedMessage<MoveProjectRiskCommand>, IIdRequest<Guid>, IDataRequest<MoveProjectRiskRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<MoveProjectRiskCommand> Validator
        => new RequestIdDataValidator<MoveProjectRiskCommand, Guid, MoveProjectRiskRequest, MoveProjectRiskRequestValidator>();
}

/// <summary>
/// Handles <see cref="MoveProjectRiskCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class MoveProjectRiskCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<MoveProjectRiskCommand, ProjectRiskModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such risk.</exception>
    /// <exception cref="BusinessConflictException">The neighbor is no longer there, or others kept changing the risks at the same moment.</exception>
    public Task<ProjectRiskModel> HandleAsync(MoveProjectRiskCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(MoveProjectRiskCommand), new { command.ProjectId, command.RiskId, command.Data });
        return ProjectLoading.ChangeRisksAsync(
            context,
            keys,
            command.ProjectId,
            ProjectLists.None,
            call,
            project => ProjectRiskMapping.ToModel(project.MoveRisk(command.RiskId, command.Data.AfterRiskId)),
            cancellationToken);
    }
}
