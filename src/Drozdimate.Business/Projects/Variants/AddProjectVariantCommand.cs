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
/// Adds a variant after the last one, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The new variant, without a module.</returns>
public record AddProjectVariantCommand(Guid ProjectId, Guid UserId, Guid IdempotencyKey, AddProjectVariantRequest Data)
    : ICommand<ProjectVariantModel>, IValidatedMessage<AddProjectVariantCommand>, IIdRequest<Guid>, IDataRequest<AddProjectVariantRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, Data };

    /// <inheritdoc />
    public AbstractValidator<AddProjectVariantCommand> Validator
        => new RequestIdDataValidator<AddProjectVariantCommand, Guid, AddProjectVariantRequest, AddProjectVariantRequestValidator>();
}

/// <summary>
/// Handles <see cref="AddProjectVariantCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class AddProjectVariantCommandHandler(AppDomainContext context) : ICommandHandler<AddProjectVariantCommand, ProjectVariantModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">The name breaks its rule, another variant has it, or the project would have too many variants.</exception>
    public async Task<ProjectVariantModel> HandleAsync(AddProjectVariantCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectVariantMapping.ToModel(project.AddVariant(VariantName.CreateOrThrow(command.Data.Name)), ProjectVariantMapping.PlanOf(project));
    }
}
