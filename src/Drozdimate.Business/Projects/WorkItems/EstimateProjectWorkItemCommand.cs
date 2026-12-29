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
/// Stores, replaces or removes the estimate of a work item of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ItemId">The work item id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The item, with its new estimate version.</returns>
public record EstimateProjectWorkItemCommand(Guid ProjectId, Guid ItemId, Guid UserId, Guid IdempotencyKey, EstimateWorkItemRequest Data)
    : ICommand<ProjectWorkItemModel>, IValidatedMessage<EstimateProjectWorkItemCommand>, IIdRequest<Guid>, IDataRequest<EstimateWorkItemRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, ItemId, Data };

    /// <inheritdoc />
    public AbstractValidator<EstimateProjectWorkItemCommand> Validator
        => new RequestIdDataValidator<EstimateProjectWorkItemCommand, Guid, EstimateWorkItemRequest, EstimateWorkItemRequestValidator>();
}

/// <summary>
/// Handles <see cref="EstimateProjectWorkItemCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class EstimateProjectWorkItemCommandHandler(AppDomainContext context) : ICommandHandler<EstimateProjectWorkItemCommand, ProjectWorkItemModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such item.</exception>
    /// <exception cref="BusinessRuleValidationException">A number or their order breaks a rule, or the item has children.</exception>
    /// <exception cref="BusinessConflictException">The estimate changed since that version.</exception>
    public async Task<ProjectWorkItemModel> HandleAsync(EstimateProjectWorkItemCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.WorkBreakdown)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        var item = project.EstimateWorkItem(command.ItemId, ProjectWorkItemMapping.ToEstimate(command.Data.Estimate), command.Data.Version);
        return ProjectWorkItemMapping.ToModel(project, item);
    }
}
