using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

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
    : ICommand<ProjectWorkItemModel>, IValidatedMessage<DescribeProjectWorkItemCommand>, IIdRequest<Guid>, IDataRequest<DescribeWorkItemRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, ItemId, Data };

    /// <inheritdoc />
    public AbstractValidator<DescribeProjectWorkItemCommand> Validator
        => new RequestIdDataValidator<DescribeProjectWorkItemCommand, Guid, DescribeWorkItemRequest, DescribeWorkItemRequestValidator>();
}

/// <summary>
/// Handles <see cref="DescribeProjectWorkItemCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class DescribeProjectWorkItemCommandHandler(AppDomainContext context) : ICommandHandler<DescribeProjectWorkItemCommand, ProjectWorkItemModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such item.</exception>
    /// <exception cref="BusinessRuleValidationException">The description is too long.</exception>
    /// <exception cref="BusinessConflictException">The item changed since that version.</exception>
    public async Task<ProjectWorkItemModel> HandleAsync(DescribeProjectWorkItemCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.WorkBreakdown)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        var item = project.DescribeWorkItem(command.ItemId, WorkItemDescription.CreateOrThrow(command.Data.Description), command.Data.Version);
        return ProjectWorkItemMapping.ToModel(project, item);
    }
}
