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
/// Stores, replaces or removes the estimate of a work item of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ItemId">The work item id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The item, with its new estimate version.</returns>
public record EstimateProjectWorkItemCommand(Guid ProjectId, Guid ItemId, Guid UserId, Guid IdempotencyKey, EstimateWorkItemRequest Data)
    : ICommand<ProjectWorkItemModel>, IValidatedMessage<EstimateProjectWorkItemCommand>, IIdRequest<Guid>, IDataRequest<EstimateWorkItemRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<EstimateProjectWorkItemCommand> Validator
        => new RequestIdDataValidator<EstimateProjectWorkItemCommand, Guid, EstimateWorkItemRequest, EstimateWorkItemRequestValidator>();
}

/// <summary>
/// Handles <see cref="EstimateProjectWorkItemCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class EstimateProjectWorkItemCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<EstimateProjectWorkItemCommand, ProjectWorkItemModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such item.</exception>
    /// <exception cref="BusinessRuleValidationException">A number or their order breaks a rule, or the item has children.</exception>
    /// <exception cref="BusinessConflictException">The estimate changed since that version, or others kept changing the work items at the same moment.</exception>
    public Task<ProjectWorkItemModel> HandleAsync(EstimateProjectWorkItemCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(EstimateProjectWorkItemCommand), new { command.ProjectId, command.ItemId, command.Data });
        return ProjectLoading.ChangeWorkBreakdownAsync(
            context,
            keys,
            command.ProjectId,
            call,
            project =>
            {
                var item = project.EstimateWorkItem(command.ItemId, ProjectWorkItemMapping.ToEstimate(command.Data.Estimate), command.Data.Version);
                return ProjectWorkItemMapping.ToModel(project, item);
            },
            cancellationToken);
    }
}
