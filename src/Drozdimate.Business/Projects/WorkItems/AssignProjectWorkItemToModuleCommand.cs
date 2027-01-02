using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Projects.Variants;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.WorkItems;

/// <summary>
/// Sets or removes the own module of a work item, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ItemId">The work item id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>Every item whose own module changed: the item, and those below it that follow it now.</returns>
public record AssignProjectWorkItemToModuleCommand(Guid ProjectId, Guid ItemId, Guid UserId, Guid IdempotencyKey, AssignModuleRequest Data)
    : ICommand<WorkItemModuleChangesModel>, IValidatedMessage<AssignProjectWorkItemToModuleCommand>, IIdRequest<Guid>, IDataRequest<AssignModuleRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, ItemId, Data };

    /// <inheritdoc />
    public AbstractValidator<AssignProjectWorkItemToModuleCommand> Validator
        => new RequestIdDataValidator<AssignProjectWorkItemToModuleCommand, Guid, AssignModuleRequest, AssignModuleRequestValidator>();
}

/// <summary>
/// Handles <see cref="AssignProjectWorkItemToModuleCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class AssignProjectWorkItemToModuleCommandHandler(AppDomainContext context) : ICommandHandler<AssignProjectWorkItemToModuleCommand, WorkItemModuleChangesModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such item.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has no such module.</exception>
    /// <exception cref="BusinessConflictException">Someone changed the module of the item since that version, or the item follows one above it.</exception>
    public async Task<WorkItemModuleChangesModel> HandleAsync(AssignProjectWorkItemToModuleCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.WorkBreakdown)
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        var changes = project.AssignWorkItem(command.ItemId, command.Data.ModuleId, command.Data.Version);
        return new WorkItemModuleChangesModel { Changes = ProjectVariantMapping.ToModels(changes) };
    }
}
