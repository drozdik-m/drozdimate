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
/// Adds a module to a variant or removes it, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="VariantId">The variant id.</param>
/// <param name="ModuleId">The module id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The variant.</returns>
public record IncludeModuleInVariantCommand(Guid ProjectId, Guid VariantId, Guid ModuleId, Guid UserId, Guid IdempotencyKey, IncludeModuleRequest Data)
    : ICommand<ProjectVariantModel>, IValidatedMessage<IncludeModuleInVariantCommand>, IIdRequest<Guid>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, VariantId, ModuleId, Data };

    /// <inheritdoc />
    public AbstractValidator<IncludeModuleInVariantCommand> Validator
        => new RequestIdValidator<IncludeModuleInVariantCommand, Guid>();
}

/// <summary>
/// Handles <see cref="IncludeModuleInVariantCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class IncludeModuleInVariantCommandHandler(AppDomainContext context) : ICommandHandler<IncludeModuleInVariantCommand, ProjectVariantModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such variant.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has no such module.</exception>
    public async Task<ProjectVariantModel> HandleAsync(IncludeModuleInVariantCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectVariantMapping.ToModel(project.IncludeModule(command.VariantId, command.ModuleId, command.Data.IsIncluded), ProjectVariantMapping.PlanOf(project));
    }
}
