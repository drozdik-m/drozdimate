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
/// Copies a risk with everything it has, directly after it, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="RiskId">The risk id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <returns>The copy.</returns>
public record DuplicateProjectRiskCommand(Guid ProjectId, Guid RiskId, Guid UserId, Guid IdempotencyKey)
    : ICommand<ProjectRiskModel>, IValidatedMessage<DuplicateProjectRiskCommand>, IIdRequest<Guid>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<DuplicateProjectRiskCommand> Validator
        => new RequestIdValidator<DuplicateProjectRiskCommand, Guid>();
}

/// <summary>
/// Handles <see cref="DuplicateProjectRiskCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class DuplicateProjectRiskCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<DuplicateProjectRiskCommand, ProjectRiskModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such risk.</exception>
    /// <exception cref="BusinessRuleValidationException">The project would have too many risks.</exception>
    /// <exception cref="BusinessConflictException">Not stored, because others kept changing the risks at the same moment.</exception>
    public Task<ProjectRiskModel> HandleAsync(DuplicateProjectRiskCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(DuplicateProjectRiskCommand), new { command.ProjectId, command.RiskId });
        return ProjectLoading.ChangeRisksAsync(
            context,
            keys,
            command.ProjectId,
            ProjectLists.None,
            call,
            project => ProjectRiskMapping.ToModel(project.DuplicateRisk(command.RiskId)),
            cancellationToken);
    }
}
