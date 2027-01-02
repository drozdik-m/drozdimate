using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Variants;

/// <summary>
/// Deletes a module of a project the person is a member of. Its entries stay, without an own module.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ModuleId">The module id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="WorkItems">How many work items the person agreed to take the module from.</param>
/// <param name="Risks">The same for risks.</param>
/// <param name="Boundaries">The same for boundaries.</param>
/// <returns>The id of the deleted module. A command needs an answer, so that a repeat can be recognized.</returns>
public record DeleteProjectModuleCommand(Guid ProjectId, Guid ModuleId, Guid UserId, Guid IdempotencyKey, int WorkItems, int Risks, int Boundaries)
    : ICommand<Guid>, IValidatedMessage<DeleteProjectModuleCommand>, IIdRequest<Guid>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, ModuleId, WorkItems, Risks, Boundaries };

    /// <inheritdoc />
    public AbstractValidator<DeleteProjectModuleCommand> Validator
        => new RequestIdValidator<DeleteProjectModuleCommand, Guid>();
}

/// <summary>
/// Handles <see cref="DeleteProjectModuleCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class DeleteProjectModuleCommandHandler(AppDomainContext context) : ICommandHandler<DeleteProjectModuleCommand, Guid>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such module (perhaps deleted already).</exception>
    /// <exception cref="BusinessConflictException">More entries have the module than agreed.</exception>
    public async Task<Guid> HandleAsync(DeleteProjectModuleCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.VariantPlan)
            .Include(e => e.WorkBreakdown)
            .Include(e => e.RiskList)
            .Include(e => e.BoundaryList)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        project.RemoveModule(command.ModuleId, new ModuleEntryCounts(command.WorkItems, command.Risks, command.Boundaries));
        return command.ModuleId;
    }
}
