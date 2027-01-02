using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Risks;

/// <summary>
/// Sets or removes the own module of a risk, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="RiskId">The risk id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The risk, with the new version of its module.</returns>
public record AssignProjectRiskToModuleCommand(Guid ProjectId, Guid RiskId, Guid UserId, Guid IdempotencyKey, AssignModuleRequest Data)
    : ICommand<ProjectRiskModel>, IValidatedMessage<AssignProjectRiskToModuleCommand>, IIdRequest<Guid>, IDataRequest<AssignModuleRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, RiskId, Data };

    /// <inheritdoc />
    public AbstractValidator<AssignProjectRiskToModuleCommand> Validator
        => new RequestIdDataValidator<AssignProjectRiskToModuleCommand, Guid, AssignModuleRequest, AssignModuleRequestValidator>();
}

/// <summary>
/// Handles <see cref="AssignProjectRiskToModuleCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class AssignProjectRiskToModuleCommandHandler(AppDomainContext context) : ICommandHandler<AssignProjectRiskToModuleCommand, ProjectRiskModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such risk.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has no such module.</exception>
    /// <exception cref="BusinessConflictException">Someone changed the module of the risk since that version, or the risk follows its work item.</exception>
    public async Task<ProjectRiskModel> HandleAsync(AssignProjectRiskToModuleCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.RiskList)
            .Include(e => e.WorkBreakdown)
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectRiskMapping.ToModel(project.AssignRisk(command.RiskId, command.Data.ModuleId, command.Data.Version));
    }
}
