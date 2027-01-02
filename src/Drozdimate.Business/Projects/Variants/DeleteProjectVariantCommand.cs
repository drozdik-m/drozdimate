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
/// Deletes a variant of a project the person is a member of. Its modules and all work stay.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="VariantId">The variant id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <returns>The id of the deleted variant. A command needs an answer, so that a repeat can be recognized.</returns>
public record DeleteProjectVariantCommand(Guid ProjectId, Guid VariantId, Guid UserId, Guid IdempotencyKey)
    : ICommand<Guid>, IValidatedMessage<DeleteProjectVariantCommand>, IIdRequest<Guid>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, VariantId };

    /// <inheritdoc />
    public AbstractValidator<DeleteProjectVariantCommand> Validator
        => new RequestIdValidator<DeleteProjectVariantCommand, Guid>();
}

/// <summary>
/// Handles <see cref="DeleteProjectVariantCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class DeleteProjectVariantCommandHandler(AppDomainContext context) : ICommandHandler<DeleteProjectVariantCommand, Guid>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such variant (perhaps deleted already).</exception>
    public async Task<Guid> HandleAsync(DeleteProjectVariantCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        project.RemoveVariant(command.VariantId);
        return command.VariantId;
    }
}
