using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Variants;

/// <summary>
/// Moves a module in the list, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ModuleId">The module id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The moved module.</returns>
public record MoveProjectModuleCommand(Guid ProjectId, Guid ModuleId, Guid UserId, Guid IdempotencyKey, MoveProjectModuleRequest Data)
    : ICommand<ProjectModuleModel>, IValidatedMessage<MoveProjectModuleCommand>, IIdRequest<Guid>, IDataRequest<MoveProjectModuleRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, ModuleId, Data };

    /// <inheritdoc />
    public AbstractValidator<MoveProjectModuleCommand> Validator
        => new RequestIdDataValidator<MoveProjectModuleCommand, Guid, MoveProjectModuleRequest, MoveProjectModuleRequestValidator>();
}

/// <summary>
/// Handles <see cref="MoveProjectModuleCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class MoveProjectModuleCommandHandler(AppDomainContext context) : ICommandHandler<MoveProjectModuleCommand, ProjectModuleModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such module.</exception>
    /// <exception cref="BusinessConflictException">The module that should be before it is no longer there.</exception>
    public async Task<ProjectModuleModel> HandleAsync(MoveProjectModuleCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectVariantMapping.ToModel(project.MoveModule(command.ModuleId, command.Data.AfterModuleId));
    }
}
