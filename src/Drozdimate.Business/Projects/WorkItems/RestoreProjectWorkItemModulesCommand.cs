using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Projects.Variants;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.WorkItems;

/// <summary>
/// Brings back the own modules that an assignment or a move removed, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ItemId">The work item id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>Every item whose own module changed. Those that are missing in it were skipped.</returns>
public record RestoreProjectWorkItemModulesCommand(Guid ProjectId, Guid ItemId, Guid UserId, Guid IdempotencyKey, RestoreWorkItemModulesRequest Data)
    : ICommand<WorkItemModuleChangesModel>, IValidatedMessage<RestoreProjectWorkItemModulesCommand>, IIdRequest<Guid>, IDataRequest<RestoreWorkItemModulesRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, ItemId, Data };

    /// <inheritdoc />
    public AbstractValidator<RestoreProjectWorkItemModulesCommand> Validator
        => new RequestIdDataValidator<RestoreProjectWorkItemModulesCommand, Guid, RestoreWorkItemModulesRequest, RestoreWorkItemModulesRequestValidator>();
}

/// <summary>
/// Handles <see cref="RestoreProjectWorkItemModulesCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class RestoreProjectWorkItemModulesCommandHandler(AppDomainContext context) : ICommandHandler<RestoreProjectWorkItemModulesCommand, WorkItemModuleChangesModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such item.</exception>
    /// <exception cref="BusinessConflictException">Someone changed the module of the item since that version, or the item follows one above it.</exception>
    public async Task<WorkItemModuleChangesModel> HandleAsync(RestoreProjectWorkItemModulesCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.WorkBreakdown)
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        var below = command.Data.Below.Select(e => new ModuleToRestore(e.WorkItemId, e.ModuleId, e.Version));
        var changes = project.RestoreWorkItemModules(command.ItemId, command.Data.ModuleId, command.Data.Version, [.. below]);
        return new WorkItemModuleChangesModel { Changes = ProjectVariantMapping.ToModels(changes) };
    }
}
