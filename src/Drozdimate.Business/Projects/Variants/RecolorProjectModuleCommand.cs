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
/// Replaces the color of a module, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ModuleId">The module id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The module, with its new version.</returns>
public record RecolorProjectModuleCommand(Guid ProjectId, Guid ModuleId, Guid UserId, Guid IdempotencyKey, RecolorProjectModuleRequest Data)
    : ICommand<ProjectModuleModel>, IValidatedMessage<RecolorProjectModuleCommand>, IIdRequest<Guid>, IDataRequest<RecolorProjectModuleRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, ModuleId, Data };

    /// <inheritdoc />
    public AbstractValidator<RecolorProjectModuleCommand> Validator
        => new RequestIdDataValidator<RecolorProjectModuleCommand, Guid, RecolorProjectModuleRequest, RecolorProjectModuleRequestValidator>();
}

/// <summary>
/// Handles <see cref="RecolorProjectModuleCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class RecolorProjectModuleCommandHandler(AppDomainContext context) : ICommandHandler<RecolorProjectModuleCommand, ProjectModuleModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such module.</exception>
    /// <exception cref="BusinessConflictException">The module changed since that version.</exception>
    public async Task<ProjectModuleModel> HandleAsync(RecolorProjectModuleCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectVariantMapping.ToModel(project.RecolorModule(command.ModuleId, ModuleColor.FromStructEnum(command.Data.Color), command.Data.Version));
    }
}
