using Drozdimate.Business.Api.Projects.Variants;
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
/// Replaces the name of a module, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ModuleId">The module id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The module, with its new version.</returns>
public record RenameProjectModuleCommand(Guid ProjectId, Guid ModuleId, Guid UserId, Guid IdempotencyKey, RenameProjectModuleRequest Data)
    : ICommand<ProjectModuleModel>, IValidatedMessage<RenameProjectModuleCommand>, IIdRequest<Guid>, IDataRequest<RenameProjectModuleRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, ModuleId, Data };

    /// <inheritdoc />
    public AbstractValidator<RenameProjectModuleCommand> Validator
        => new RequestIdDataValidator<RenameProjectModuleCommand, Guid, RenameProjectModuleRequest, RenameProjectModuleRequestValidator>();
}

/// <summary>
/// Handles <see cref="RenameProjectModuleCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class RenameProjectModuleCommandHandler(AppDomainContext context) : ICommandHandler<RenameProjectModuleCommand, ProjectModuleModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such module.</exception>
    /// <exception cref="BusinessRuleValidationException">The name breaks its rule, or another module has it.</exception>
    /// <exception cref="BusinessConflictException">The module changed since that version.</exception>
    public async Task<ProjectModuleModel> HandleAsync(RenameProjectModuleCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectVariantMapping.ToModel(project.RenameModule(command.ModuleId, ModuleName.CreateOrThrow(command.Data.Name), command.Data.Version));
    }
}
