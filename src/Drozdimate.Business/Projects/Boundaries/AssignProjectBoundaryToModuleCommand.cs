using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Boundaries;

/// <summary>
/// Sets or removes the own module of a boundary, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="BoundaryId">The boundary id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The boundary, with the new version of its module.</returns>
public record AssignProjectBoundaryToModuleCommand(Guid ProjectId, Guid BoundaryId, Guid UserId, Guid IdempotencyKey, AssignModuleRequest Data)
    : ICommand<ProjectBoundaryModel>, IValidatedMessage<AssignProjectBoundaryToModuleCommand>, IIdRequest<Guid>, IDataRequest<AssignModuleRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, BoundaryId, Data };

    /// <inheritdoc />
    public AbstractValidator<AssignProjectBoundaryToModuleCommand> Validator
        => new RequestIdDataValidator<AssignProjectBoundaryToModuleCommand, Guid, AssignModuleRequest, AssignModuleRequestValidator>();
}

/// <summary>
/// Handles <see cref="AssignProjectBoundaryToModuleCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class AssignProjectBoundaryToModuleCommandHandler(AppDomainContext context) : ICommandHandler<AssignProjectBoundaryToModuleCommand, ProjectBoundaryModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such boundary.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has no such module.</exception>
    /// <exception cref="BusinessConflictException">Someone changed the module of the boundary since that version.</exception>
    public async Task<ProjectBoundaryModel> HandleAsync(AssignProjectBoundaryToModuleCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.BoundaryList)
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectBoundaryMapping.ToModel(project.AssignBoundary(command.BoundaryId, command.Data.ModuleId, command.Data.Version));
    }
}
