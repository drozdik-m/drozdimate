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
/// Adds a module after the last one, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The new module, with its color.</returns>
public record AddProjectModuleCommand(Guid ProjectId, Guid UserId, Guid IdempotencyKey, AddProjectModuleRequest Data)
    : ICommand<ProjectModuleModel>, IValidatedMessage<AddProjectModuleCommand>, IIdRequest<Guid>, IDataRequest<AddProjectModuleRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, Data };

    /// <inheritdoc />
    public AbstractValidator<AddProjectModuleCommand> Validator
        => new RequestIdDataValidator<AddProjectModuleCommand, Guid, AddProjectModuleRequest, AddProjectModuleRequestValidator>();
}

/// <summary>
/// Handles <see cref="AddProjectModuleCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class AddProjectModuleCommandHandler(AppDomainContext context) : ICommandHandler<AddProjectModuleCommand, ProjectModuleModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">The name breaks its rule, another module has it, or the project would have too many modules.</exception>
    public async Task<ProjectModuleModel> HandleAsync(AddProjectModuleCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectVariantMapping.ToModel(project.AddModule(ModuleName.CreateOrThrow(command.Data.Name)));
    }
}
