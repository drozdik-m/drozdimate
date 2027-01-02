using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Projects.Variants;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.WorkItems;

/// <summary>
/// Moves a work item with everything below it, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ItemId">The work item id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The moved item, and the own modules the move removed.</returns>
public record MoveProjectWorkItemCommand(Guid ProjectId, Guid ItemId, Guid UserId, Guid IdempotencyKey, MoveWorkItemRequest Data)
    : ICommand<MovedWorkItemModel>, IValidatedMessage<MoveProjectWorkItemCommand>, IIdRequest<Guid>, IDataRequest<MoveWorkItemRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, ItemId, Data };

    /// <inheritdoc />
    public AbstractValidator<MoveProjectWorkItemCommand> Validator
        => new RequestIdDataValidator<MoveProjectWorkItemCommand, Guid, MoveWorkItemRequest, MoveWorkItemRequestValidator>();
}

/// <summary>
/// Handles <see cref="MoveProjectWorkItemCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class MoveProjectWorkItemCommandHandler(AppDomainContext context) : ICommandHandler<MoveProjectWorkItemCommand, MovedWorkItemModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the item or area does not exist.</exception>
    /// <exception cref="BusinessRuleValidationException">The target is the item itself or below it, or the tree would get too deep.</exception>
    /// <exception cref="BusinessConflictException">The parent or neighbor is no longer there.</exception>
    public async Task<MovedWorkItemModel> HandleAsync(MoveProjectWorkItemCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.WorkBreakdown)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        var moved = project.MoveWorkItem(command.ItemId, command.Data.AreaId, command.Data.ParentWorkItemId, command.Data.AfterItemId);
        return new MovedWorkItemModel
        {
            Item = ProjectWorkItemMapping.ToModel(project, moved.Item),
            ModuleChanges = ProjectVariantMapping.ToModels(moved.ModuleChanges),
        };
    }
}
