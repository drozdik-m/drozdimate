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
/// Renames a work item of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ItemId">The work item id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The item, with its new version.</returns>
public record RenameProjectWorkItemCommand(Guid ProjectId, Guid ItemId, Guid UserId, Guid IdempotencyKey, RenameWorkItemRequest Data)
    : ICommand<ProjectWorkItemModel>, IValidatedMessage<RenameProjectWorkItemCommand>, IIdRequest<Guid>, IDataRequest<RenameWorkItemRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, ItemId, Data };

    /// <inheritdoc />
    public AbstractValidator<RenameProjectWorkItemCommand> Validator
        => new RequestIdDataValidator<RenameProjectWorkItemCommand, Guid, RenameWorkItemRequest, RenameWorkItemRequestValidator>();
}

/// <summary>
/// Handles <see cref="RenameProjectWorkItemCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class RenameProjectWorkItemCommandHandler(AppDomainContext context) : ICommandHandler<RenameProjectWorkItemCommand, ProjectWorkItemModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such item.</exception>
    /// <exception cref="BusinessRuleValidationException">The name breaks its rule.</exception>
    /// <exception cref="BusinessConflictException">The item changed since that version.</exception>
    public async Task<ProjectWorkItemModel> HandleAsync(RenameProjectWorkItemCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.WorkBreakdown)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        var item = project.RenameWorkItem(command.ItemId, WorkItemName.CreateOrThrow(command.Data.Name), command.Data.Version);
        return ProjectWorkItemMapping.ToModel(project, item);
    }
}
