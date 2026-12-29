using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.WorkItems;

/// <summary>
/// Deletes a work item with everything below it, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ItemId">The work item id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <returns>What <see cref="RestoreProjectWorkItemsCommand"/> needs to undo it.</returns>
public record DeleteProjectWorkItemCommand(Guid ProjectId, Guid ItemId, Guid UserId, Guid IdempotencyKey)
    : ICommand<DeletedWorkItemsModel>, IValidatedMessage<DeleteProjectWorkItemCommand>, IIdRequest<Guid>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, ItemId };

    /// <inheritdoc />
    public AbstractValidator<DeleteProjectWorkItemCommand> Validator
        => new RequestIdValidator<DeleteProjectWorkItemCommand, Guid>();
}

/// <summary>
/// Handles <see cref="DeleteProjectWorkItemCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class DeleteProjectWorkItemCommandHandler(AppDomainContext context) : ICommandHandler<DeleteProjectWorkItemCommand, DeletedWorkItemsModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such item.</exception>
    public async Task<DeletedWorkItemsModel> HandleAsync(DeleteProjectWorkItemCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.WorkBreakdown)
            .Include(e => e.RiskList)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectWorkItemMapping.ToModel(project.RemoveWorkItem(command.ItemId));
    }
}
