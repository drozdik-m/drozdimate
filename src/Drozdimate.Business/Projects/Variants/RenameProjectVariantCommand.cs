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
/// Replaces the name of a variant, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="VariantId">The variant id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The variant, with its new version.</returns>
public record RenameProjectVariantCommand(Guid ProjectId, Guid VariantId, Guid UserId, Guid IdempotencyKey, RenameProjectVariantRequest Data)
    : ICommand<ProjectVariantModel>, IValidatedMessage<RenameProjectVariantCommand>, IIdRequest<Guid>, IDataRequest<RenameProjectVariantRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, VariantId, Data };

    /// <inheritdoc />
    public AbstractValidator<RenameProjectVariantCommand> Validator
        => new RequestIdDataValidator<RenameProjectVariantCommand, Guid, RenameProjectVariantRequest, RenameProjectVariantRequestValidator>();
}

/// <summary>
/// Handles <see cref="RenameProjectVariantCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class RenameProjectVariantCommandHandler(AppDomainContext context) : ICommandHandler<RenameProjectVariantCommand, ProjectVariantModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such variant.</exception>
    /// <exception cref="BusinessRuleValidationException">The name breaks its rule, or another variant has it.</exception>
    /// <exception cref="BusinessConflictException">Someone renamed the variant since that version.</exception>
    public async Task<ProjectVariantModel> HandleAsync(RenameProjectVariantCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectVariantMapping.ToModel(project.RenameVariant(command.VariantId, VariantName.CreateOrThrow(command.Data.Name), command.Data.Version), ProjectVariantMapping.PlanOf(project));
    }
}
