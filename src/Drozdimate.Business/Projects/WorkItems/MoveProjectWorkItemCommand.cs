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
/// Moves a work item with everything below it, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ItemId">The work item id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The moved item. Items below it changed only their area, when the target is in another one.</returns>
public record MoveProjectWorkItemCommand(Guid ProjectId, Guid ItemId, Guid UserId, Guid IdempotencyKey, MoveWorkItemRequest Data)
    : ICommand<ProjectWorkItemModel>, IValidatedMessage<MoveProjectWorkItemCommand>, IIdRequest<Guid>, IDataRequest<MoveWorkItemRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<MoveProjectWorkItemCommand> Validator
        => new RequestIdDataValidator<MoveProjectWorkItemCommand, Guid, MoveWorkItemRequest, MoveWorkItemRequestValidator>();
}

/// <summary>
/// Handles <see cref="MoveProjectWorkItemCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class MoveProjectWorkItemCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<MoveProjectWorkItemCommand, ProjectWorkItemModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the item or area does not exist.</exception>
    /// <exception cref="BusinessRuleValidationException">The target is the item itself or below it, or the tree would get too deep.</exception>
    /// <exception cref="BusinessConflictException">The parent or neighbor is no longer there, or others kept changing the work items at the same moment.</exception>
    public Task<ProjectWorkItemModel> HandleAsync(MoveProjectWorkItemCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(MoveProjectWorkItemCommand), new { command.ProjectId, command.ItemId, command.Data });
        return ProjectLoading.ChangeWorkBreakdownAsync(
            context,
            keys,
            command.ProjectId,
            call,
            project =>
            {
                var item = project.MoveWorkItem(command.ItemId, command.Data.AreaId, command.Data.ParentWorkItemId, command.Data.AfterItemId);
                return ProjectWorkItemMapping.ToModel(project, item);
            },
            cancellationToken);
    }
}
