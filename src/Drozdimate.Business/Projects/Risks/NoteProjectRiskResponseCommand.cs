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
/// Replaces the note about the response of a risk of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="RiskId">The risk id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The risk, with its new version.</returns>
public record NoteProjectRiskResponseCommand(Guid ProjectId, Guid RiskId, Guid UserId, Guid IdempotencyKey, NoteProjectRiskResponseRequest Data)
    : ICommand<ProjectRiskModel>, IValidatedMessage<NoteProjectRiskResponseCommand>, IIdRequest<Guid>, IDataRequest<NoteProjectRiskResponseRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<NoteProjectRiskResponseCommand> Validator
        => new RequestIdDataValidator<NoteProjectRiskResponseCommand, Guid, NoteProjectRiskResponseRequest, NoteProjectRiskResponseRequestValidator>();
}

/// <summary>
/// Handles <see cref="NoteProjectRiskResponseCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class NoteProjectRiskResponseCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<NoteProjectRiskResponseCommand, ProjectRiskModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such risk.</exception>
    /// <exception cref="BusinessRuleValidationException">The note is too long.</exception>
    /// <exception cref="BusinessConflictException">The risk changed since that version, or others kept changing the risks at the same moment.</exception>
    public Task<ProjectRiskModel> HandleAsync(NoteProjectRiskResponseCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(NoteProjectRiskResponseCommand), new { command.ProjectId, command.RiskId, command.Data });
        return ProjectLoading.ChangeRisksAsync(
            context,
            keys,
            command.ProjectId,
            ProjectLists.None,
            call,
            project => ProjectRiskMapping.ToModel(project.NoteRiskResponse(command.RiskId, RiskResponseNote.CreateOrThrow(command.Data.Note), command.Data.Version)),
            cancellationToken);
    }
}
