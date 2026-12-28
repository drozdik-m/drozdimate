using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Risks;

/// <summary>
/// Replaces the statement of a risk of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="RiskId">The risk id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The risk, with its new version.</returns>
public record ChangeProjectRiskTextCommand(Guid ProjectId, Guid RiskId, Guid UserId, Guid IdempotencyKey, ChangeProjectRiskTextRequest Data)
    : ICommand<ProjectRiskModel>, IValidatedMessage<ChangeProjectRiskTextCommand>, IIdRequest<Guid>, IDataRequest<ChangeProjectRiskTextRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<ChangeProjectRiskTextCommand> Validator
        => new RequestIdDataValidator<ChangeProjectRiskTextCommand, Guid, ChangeProjectRiskTextRequest, ChangeProjectRiskTextRequestValidator>();
}

/// <summary>
/// Handles <see cref="ChangeProjectRiskTextCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class ChangeProjectRiskTextCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<ChangeProjectRiskTextCommand, ProjectRiskModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such risk.</exception>
    /// <exception cref="BusinessRuleValidationException">The text breaks its rule.</exception>
    /// <exception cref="BusinessConflictException">The risk changed since that version, or others kept changing the risks at the same moment.</exception>
    public Task<ProjectRiskModel> HandleAsync(ChangeProjectRiskTextCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(ChangeProjectRiskTextCommand), new { command.ProjectId, command.RiskId, command.Data });
        return ProjectLoading.ChangeRisksAsync(
            context,
            keys,
            command.ProjectId,
            ProjectLists.None,
            call,
            project => ProjectRiskMapping.ToModel(project.ChangeRiskText(command.RiskId, RiskText.CreateOrThrow(command.Data.Text), command.Data.Version)),
            cancellationToken);
    }
}
