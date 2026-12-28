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
/// Undoes a delete of work items, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The new items and their ids.</returns>
public record RestoreProjectWorkItemsCommand(Guid ProjectId, Guid UserId, Guid IdempotencyKey, RestoreWorkItemsRequest Data)
    : ICommand<RestoredWorkItemsModel>, IValidatedMessage<RestoreProjectWorkItemsCommand>, IIdRequest<Guid>, IDataRequest<RestoreWorkItemsRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<RestoreProjectWorkItemsCommand> Validator
        => new RequestIdDataValidator<RestoreProjectWorkItemsCommand, Guid, RestoreWorkItemsRequest, RestoreWorkItemsRequestValidator>();
}

/// <summary>
/// Handles <see cref="RestoreProjectWorkItemsCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class RestoreProjectWorkItemsCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<RestoreProjectWorkItemsCommand, RestoredWorkItemsModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the area is gone.</exception>
    /// <exception cref="BusinessRuleValidationException">The copy is not valid, or the project would have too many items.</exception>
    /// <exception cref="BusinessConflictException">Not stored, because others kept changing the work items at the same moment.</exception>
    public Task<RestoredWorkItemsModel> HandleAsync(RestoreProjectWorkItemsCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(RestoreProjectWorkItemsCommand), new { command.ProjectId, command.Data });
        return ProjectLoading.ChangeWorkBreakdownWithRisksAsync(
            context,
            keys,
            command.ProjectId,
            call,
            project =>
            {
                var restored = project.RestoreWorkItems(ProjectWorkItemMapping.ToDeletedWorkItems(command.Data));
                return new RestoredWorkItemsModel
                {
                    Items = ProjectWorkItemMapping.ToModels(project, restored.Items),
                    Ids = [.. restored.NewIds.Select(e => new RestoredWorkItemIdModel { OldId = e.Key, NewId = e.Value })],
                    AtTopLevel = restored.AtTopLevel,
                };
            },
            cancellationToken);
    }
}
