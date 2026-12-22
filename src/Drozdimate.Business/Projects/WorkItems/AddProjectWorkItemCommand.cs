using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.WorkItems;

/// <summary>
/// Adds a work item after its last sibling, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The new item.</returns>
public record AddProjectWorkItemCommand(Guid ProjectId, Guid UserId, Guid IdempotencyKey, AddWorkItemRequest Data)
    : ICommand<ProjectWorkItemModel>, IValidatedMessage<AddProjectWorkItemCommand>, IIdRequest<Guid>, IDataRequest<AddWorkItemRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<AddProjectWorkItemCommand> Validator
        => new RequestIdDataValidator<AddProjectWorkItemCommand, Guid, AddWorkItemRequest, AddWorkItemRequestValidator>();
}

/// <summary>
/// Handles <see cref="AddProjectWorkItemCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class AddProjectWorkItemCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<AddProjectWorkItemCommand, ProjectWorkItemModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the area or parent does not exist.</exception>
    /// <exception cref="BusinessRuleValidationException">The name breaks its rule, or the project has too many items or levels.</exception>
    /// <exception cref="BusinessConflictException">Not stored, because others kept changing the work items at the same moment.</exception>
    public Task<ProjectWorkItemModel> HandleAsync(AddProjectWorkItemCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(AddProjectWorkItemCommand), new { command.ProjectId, command.Data });
        return ProjectLoading.ChangeWorkBreakdownAsync(
            context,
            keys,
            command.ProjectId,
            call,
            project =>
            {
                var item = project.AddWorkItem(command.Data.AreaId, command.Data.ParentWorkItemId, WorkItemName.CreateOrThrow(command.Data.Name));
                return ProjectWorkItemMapping.ToModel(project, item);
            },
            cancellationToken);
    }
}
