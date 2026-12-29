using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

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
    : ICommand<ProjectWorkItemsModel>, IValidatedMessage<DuplicateProjectWorkItemCommand>, IIdRequest<Guid>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, ItemId };

    /// <inheritdoc />
    public AbstractValidator<DuplicateProjectWorkItemCommand> Validator
        => new RequestIdValidator<DuplicateProjectWorkItemCommand, Guid>();
}

/// <summary>
/// Handles <see cref="DuplicateProjectWorkItemCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class DuplicateProjectWorkItemCommandHandler(AppDomainContext context) : ICommandHandler<DuplicateProjectWorkItemCommand, ProjectWorkItemsModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such item.</exception>
    /// <exception cref="BusinessRuleValidationException">The project would have too many items.</exception>
    public async Task<ProjectWorkItemsModel> HandleAsync(DuplicateProjectWorkItemCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.WorkBreakdown)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        var copies = project.DuplicateWorkItem(command.ItemId);
        return new ProjectWorkItemsModel { Items = ProjectWorkItemMapping.ToModels(project, copies) };
    }
}
