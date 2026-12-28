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
/// Sets or removes the impact in man-hours of a risk of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="RiskId">The risk id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The risk, with its new version.</returns>
public record SetProjectRiskImpactMhCommand(Guid ProjectId, Guid RiskId, Guid UserId, Guid IdempotencyKey, SetProjectRiskImpactMhRequest Data)
    : ICommand<ProjectRiskModel>, IValidatedMessage<SetProjectRiskImpactMhCommand>, IIdRequest<Guid>, IDataRequest<SetProjectRiskImpactMhRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<SetProjectRiskImpactMhCommand> Validator
        => new RequestIdDataValidator<SetProjectRiskImpactMhCommand, Guid, SetProjectRiskImpactMhRequest, SetProjectRiskImpactMhRequestValidator>();
}

/// <summary>
/// Handles <see cref="SetProjectRiskImpactMhCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class SetProjectRiskImpactMhCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<SetProjectRiskImpactMhCommand, ProjectRiskModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such risk.</exception>
    /// <exception cref="BusinessRuleValidationException">The number is not allowed.</exception>
    /// <exception cref="BusinessConflictException">The risk changed since that version, or others kept changing the risks at the same moment.</exception>
    public Task<ProjectRiskModel> HandleAsync(SetProjectRiskImpactMhCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(SetProjectRiskImpactMhCommand), new { command.ProjectId, command.RiskId, command.Data });
        return ProjectLoading.ChangeRisksAsync(
            context,
            keys,
            command.ProjectId,
            ProjectLists.None,
            call,
            project => ProjectRiskMapping.ToModel(project.SetRiskImpactMh(command.RiskId, ProjectRiskMapping.ToImpactMh(command.Data.ImpactMh), command.Data.Version)),
            cancellationToken);
    }
}
