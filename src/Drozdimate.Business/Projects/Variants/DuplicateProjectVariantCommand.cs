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
/// Copies a variant with its modules, directly after it and with the next free name, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="VariantId">The variant id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <returns>The copy.</returns>
public record DuplicateProjectVariantCommand(Guid ProjectId, Guid VariantId, Guid UserId, Guid IdempotencyKey)
    : ICommand<ProjectVariantModel>, IValidatedMessage<DuplicateProjectVariantCommand>, IIdRequest<Guid>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, VariantId };

    /// <inheritdoc />
    public AbstractValidator<DuplicateProjectVariantCommand> Validator
        => new RequestIdValidator<DuplicateProjectVariantCommand, Guid>();
}

/// <summary>
/// Handles <see cref="DuplicateProjectVariantCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class DuplicateProjectVariantCommandHandler(AppDomainContext context) : ICommandHandler<DuplicateProjectVariantCommand, ProjectVariantModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such variant.</exception>
    /// <exception cref="BusinessRuleValidationException">The project would have too many variants.</exception>
    public async Task<ProjectVariantModel> HandleAsync(DuplicateProjectVariantCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectVariantMapping.ToModel(project.DuplicateVariant(command.VariantId), ProjectVariantMapping.PlanOf(project));
    }
}
