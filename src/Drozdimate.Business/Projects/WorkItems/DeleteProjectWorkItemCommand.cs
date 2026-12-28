using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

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
    : ICommand<DeletedWorkItemsModel>, IValidatedMessage<DeleteProjectWorkItemCommand>, IIdRequest<Guid>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<DeleteProjectWorkItemCommand> Validator
        => new RequestIdValidator<DeleteProjectWorkItemCommand, Guid>();
}

/// <summary>
/// Handles <see cref="DeleteProjectWorkItemCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class DeleteProjectWorkItemCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<DeleteProjectWorkItemCommand, DeletedWorkItemsModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such item.</exception>
    /// <exception cref="BusinessConflictException">Not stored, because others kept changing the work items at the same moment.</exception>
    public Task<DeletedWorkItemsModel> HandleAsync(DeleteProjectWorkItemCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(DeleteProjectWorkItemCommand), new { command.ProjectId, command.ItemId });
        return ProjectLoading.ChangeWorkBreakdownWithRisksAsync(
            context,
            keys,
            command.ProjectId,
            call,
            project => ProjectWorkItemMapping.ToModel(project.RemoveWorkItem(command.ItemId)),
            cancellationToken);
    }
}
