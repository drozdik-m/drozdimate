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
/// Moves a variant in the list, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="VariantId">The variant id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The moved variant.</returns>
public record MoveProjectVariantCommand(Guid ProjectId, Guid VariantId, Guid UserId, Guid IdempotencyKey, MoveProjectVariantRequest Data)
    : ICommand<ProjectVariantModel>, IValidatedMessage<MoveProjectVariantCommand>, IIdRequest<Guid>, IDataRequest<MoveProjectVariantRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, VariantId, Data };

    /// <inheritdoc />
    public AbstractValidator<MoveProjectVariantCommand> Validator
        => new RequestIdDataValidator<MoveProjectVariantCommand, Guid, MoveProjectVariantRequest, MoveProjectVariantRequestValidator>();
}

/// <summary>
/// Handles <see cref="MoveProjectVariantCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class MoveProjectVariantCommandHandler(AppDomainContext context) : ICommandHandler<MoveProjectVariantCommand, ProjectVariantModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such variant.</exception>
    /// <exception cref="BusinessConflictException">The variant that should be before it is no longer there.</exception>
    public async Task<ProjectVariantModel> HandleAsync(MoveProjectVariantCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectVariantMapping.ToModel(project.MoveVariant(command.VariantId, command.Data.AfterVariantId), ProjectVariantMapping.PlanOf(project));
    }
}
