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
/// Copies a work item with everything below it as its next sibling, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ItemId">The work item id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <returns>The copies, the copy of the item first.</returns>
public record DuplicateProjectWorkItemCommand(Guid ProjectId, Guid ItemId, Guid UserId, Guid IdempotencyKey)
    : ICommand<ProjectWorkItemsModel>, IValidatedMessage<DuplicateProjectWorkItemCommand>, IIdRequest<Guid>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<DuplicateProjectWorkItemCommand> Validator
        => new RequestIdValidator<DuplicateProjectWorkItemCommand, Guid>();
}

/// <summary>
/// Handles <see cref="DuplicateProjectWorkItemCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class DuplicateProjectWorkItemCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<DuplicateProjectWorkItemCommand, ProjectWorkItemsModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such item.</exception>
    /// <exception cref="BusinessRuleValidationException">The project would have too many items.</exception>
    /// <exception cref="BusinessConflictException">Not stored, because others kept changing the work items at the same moment.</exception>
    public Task<ProjectWorkItemsModel> HandleAsync(DuplicateProjectWorkItemCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(DuplicateProjectWorkItemCommand), new { command.ProjectId, command.ItemId });
        return ProjectLoading.ChangeWorkBreakdownAsync(
            context,
            keys,
            command.ProjectId,
            call,
            project =>
            {
                var copies = project.DuplicateWorkItem(command.ItemId);
                return new ProjectWorkItemsModel { Items = ProjectWorkItemMapping.ToModels(project, copies) };
            },
            cancellationToken);
    }
}
