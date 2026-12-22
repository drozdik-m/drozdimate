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
/// Replaces the description of a work item of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ItemId">The work item id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The item, with its new version.</returns>
public record DescribeProjectWorkItemCommand(Guid ProjectId, Guid ItemId, Guid UserId, Guid IdempotencyKey, DescribeWorkItemRequest Data)
    : ICommand<ProjectWorkItemModel>, IValidatedMessage<DescribeProjectWorkItemCommand>, IIdRequest<Guid>, IDataRequest<DescribeWorkItemRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<DescribeProjectWorkItemCommand> Validator
        => new RequestIdDataValidator<DescribeProjectWorkItemCommand, Guid, DescribeWorkItemRequest, DescribeWorkItemRequestValidator>();
}

/// <summary>
/// Handles <see cref="DescribeProjectWorkItemCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class DescribeProjectWorkItemCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<DescribeProjectWorkItemCommand, ProjectWorkItemModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such item.</exception>
    /// <exception cref="BusinessRuleValidationException">The description is too long.</exception>
    /// <exception cref="BusinessConflictException">The item changed since that version, or others kept changing the work items at the same moment.</exception>
    public Task<ProjectWorkItemModel> HandleAsync(DescribeProjectWorkItemCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(DescribeProjectWorkItemCommand), new { command.ProjectId, command.ItemId, command.Data });
        return ProjectLoading.ChangeWorkBreakdownAsync(
            context,
            keys,
            command.ProjectId,
            call,
            project =>
            {
                var item = project.DescribeWorkItem(command.ItemId, WorkItemDescription.CreateOrThrow(command.Data.Description), command.Data.Version);
                return ProjectWorkItemMapping.ToModel(project, item);
            },
            cancellationToken);
    }
}
