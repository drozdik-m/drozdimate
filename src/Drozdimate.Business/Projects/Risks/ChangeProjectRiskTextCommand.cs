using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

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
    : ICommand<ProjectRiskModel>, IValidatedMessage<ChangeProjectRiskTextCommand>, IIdRequest<Guid>, IDataRequest<ChangeProjectRiskTextRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, RiskId, Data };

    /// <inheritdoc />
    public AbstractValidator<ChangeProjectRiskTextCommand> Validator
        => new RequestIdDataValidator<ChangeProjectRiskTextCommand, Guid, ChangeProjectRiskTextRequest, ChangeProjectRiskTextRequestValidator>();
}

/// <summary>
/// Handles <see cref="ChangeProjectRiskTextCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class ChangeProjectRiskTextCommandHandler(AppDomainContext context) : ICommandHandler<ChangeProjectRiskTextCommand, ProjectRiskModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such risk.</exception>
    /// <exception cref="BusinessRuleValidationException">The text breaks its rule.</exception>
    /// <exception cref="BusinessConflictException">The risk changed since that version.</exception>
    public async Task<ProjectRiskModel> HandleAsync(ChangeProjectRiskTextCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.RiskList)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectRiskMapping.ToModel(project.ChangeRiskText(command.RiskId, RiskText.CreateOrThrow(command.Data.Text), command.Data.Version));
    }
}
