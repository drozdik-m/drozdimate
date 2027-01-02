using System.Net.Mime;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Business.Projects.WorkItems;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Idempotency;
using MartinDrozdik.DDD.Mediator;
using Microsoft.AspNetCore.Mvc;

namespace Drozdimate.Server.Projects;

/// <summary>
/// The <c>/api/projects/{projectId}/work-items</c> endpoints: the work items of one of the signed-in person's projects (contracts/http-api.md of feature 005).
/// </summary>
/// <remarks>
/// A project the signed-in person is not a member of answers 404, as if it did not exist: <c>AppDomainContext</c> hides it from every action.
/// Changes answer with the created or changed items only. Siblings whose position shifted are not listed; the caller shifts them itself.
/// Changes need an <see cref="IdempotencyKeyHeader"/>, so a request whose answer got lost can be sent again.
/// </remarks>
/// <param name="mediator">Sends the commands and queries.</param>
[Route("api/projects/{projectId:guid}/work-items")]
[Tags("Project work items")]
public class ProjectWorkItemsController(IMediator mediator) : ApiControllerBase
{
    /// <summary>
    /// Lists the work items of one of the signed-in person's projects.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>All items, ordered by area, parent and position.</returns>
    [HttpGet]
    [EndpointName("GetProjectWorkItems")]
    [EndpointSummary("The work items of a project")]
    [ProducesResponseType<ProjectWorkItemsModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectWorkItemsModel> GetListAsync(Guid projectId, CancellationToken cancellationToken)
        => mediator.SendQuery<GetProjectWorkItemsQuery, ProjectWorkItemsModel>(new GetProjectWorkItemsQuery(projectId), cancellationToken);

    /// <summary>
    /// Adds a work item after its last sibling.
    /// </summary>
    /// <remarks>
    /// Answers 200 rather than 201: there is no single-item resource for a <c>Location</c>.
    /// </remarks>
    /// <param name="projectId">The project id.</param>
    /// <param name="request">The place and the name.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The new item.</returns>
    [HttpPost]
    [RequiresIdempotencyKey]
    [EndpointName("AddProjectWorkItem")]
    [EndpointSummary("Add a work item")]
    [ProducesResponseType<ProjectWorkItemModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectWorkItemModel> AddAsync(Guid projectId, AddWorkItemRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<AddProjectWorkItemCommand, ProjectWorkItemModel>(new AddProjectWorkItemCommand(projectId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Renames a work item.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="itemId">The work item id.</param>
    /// <param name="request">The name and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The item, with its new version.</returns>
    [HttpPut("{itemId:guid}/name")]
    [RequiresIdempotencyKey]
    [EndpointName("RenameProjectWorkItem")]
    [EndpointSummary("Rename a work item")]
    [ProducesResponseType<ProjectWorkItemModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectWorkItemModel> RenameAsync(Guid projectId, Guid itemId, RenameWorkItemRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<RenameProjectWorkItemCommand, ProjectWorkItemModel>(new RenameProjectWorkItemCommand(projectId, itemId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Replaces the description of a work item.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="itemId">The work item id.</param>
    /// <param name="request">The description and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The item, with its new version.</returns>
    [HttpPut("{itemId:guid}/description")]
    [RequiresIdempotencyKey]
    [EndpointName("DescribeProjectWorkItem")]
    [EndpointSummary("Change the description of a work item")]
    [ProducesResponseType<ProjectWorkItemModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectWorkItemModel> DescribeAsync(Guid projectId, Guid itemId, DescribeWorkItemRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<DescribeProjectWorkItemCommand, ProjectWorkItemModel>(new DescribeProjectWorkItemCommand(projectId, itemId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Stores, replaces or removes the estimate of a work item without children.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="itemId">The work item id.</param>
    /// <param name="request">The three numbers, or none to remove the estimate, and the version they were edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The item, with its new estimate version.</returns>
    [HttpPut("{itemId:guid}/estimate")]
    [RequiresIdempotencyKey]
    [EndpointName("EstimateProjectWorkItem")]
    [EndpointSummary("Estimate a work item")]
    [ProducesResponseType<ProjectWorkItemModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectWorkItemModel> EstimateAsync(Guid projectId, Guid itemId, EstimateWorkItemRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<EstimateProjectWorkItemCommand, ProjectWorkItemModel>(new EstimateProjectWorkItemCommand(projectId, itemId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Moves a work item with everything below it, also to another area.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="itemId">The work item id.</param>
    /// <param name="request">The new place, relative to a neighbor.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The moved item, and the own modules it and those below it lost.</returns>
    [HttpPut("{itemId:guid}/place")]
    [RequiresIdempotencyKey]
    [EndpointName("MoveProjectWorkItem")]
    [EndpointSummary("Move a work item")]
    [ProducesResponseType<MovedWorkItemModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<MovedWorkItemModel> MoveAsync(Guid projectId, Guid itemId, MoveWorkItemRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<MoveProjectWorkItemCommand, MovedWorkItemModel>(new MoveProjectWorkItemCommand(projectId, itemId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Copies a work item with everything below it, as its next sibling.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="itemId">The work item id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The copies, the copy of the item first.</returns>
    [HttpPost("{itemId:guid}/duplicate")]
    [RequiresIdempotencyKey]
    [EndpointName("DuplicateProjectWorkItem")]
    [EndpointSummary("Duplicate a work item")]
    [ProducesResponseType<ProjectWorkItemsModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectWorkItemsModel> DuplicateAsync(Guid projectId, Guid itemId, CancellationToken cancellationToken)
        => mediator.SendCommand<DuplicateProjectWorkItemCommand, ProjectWorkItemsModel>(new DuplicateProjectWorkItemCommand(projectId, itemId, CurrentUserId, IdempotencyKeyHeader.Read(Request)), cancellationToken);

    /// <summary>
    /// Deletes a work item with everything below it.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="itemId">The work item id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>What a restore needs to undo the delete.</returns>
    [HttpDelete("{itemId:guid}")]
    [RequiresIdempotencyKey]
    [EndpointName("DeleteProjectWorkItem")]
    [EndpointSummary("Delete a work item")]
    [ProducesResponseType<DeletedWorkItemsModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<DeletedWorkItemsModel> DeleteAsync(Guid projectId, Guid itemId, CancellationToken cancellationToken)
        => mediator.SendCommand<DeleteProjectWorkItemCommand, DeletedWorkItemsModel>(new DeleteProjectWorkItemCommand(projectId, itemId, CurrentUserId, IdempotencyKeyHeader.Read(Request)), cancellationToken);

    /// <summary>
    /// Puts deleted work items back, as new items with new ids.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="request">The answer of the delete.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The new items, their ids by the former ones, and whether they had to go to the top level.</returns>
    [HttpPost("restore")]
    [RequiresIdempotencyKey]
    [EndpointName("RestoreProjectWorkItems")]
    [EndpointSummary("Undo the deletion of work items")]
    [ProducesResponseType<RestoredWorkItemsModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<RestoredWorkItemsModel> RestoreAsync(Guid projectId, RestoreWorkItemsRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<RestoreProjectWorkItemsCommand, RestoredWorkItemsModel>(new RestoreProjectWorkItemsCommand(projectId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Sets or removes the own module of a work item. Items below it then follow it and lose their own.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="itemId">The work item id.</param>
    /// <param name="request">The module, or none, and the version of the module it replaces.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>Every item whose own module changed.</returns>
    [HttpPut("{itemId:guid}/module")]
    [RequiresIdempotencyKey]
    [EndpointName("AssignProjectWorkItemToModule")]
    [EndpointSummary("Assign a work item to a module")]
    [ProducesResponseType<WorkItemModuleChangesModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<WorkItemModuleChangesModel> AssignAsync(Guid projectId, Guid itemId, AssignModuleRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<AssignProjectWorkItemToModuleCommand, WorkItemModuleChangesModel>(new AssignProjectWorkItemToModuleCommand(projectId, itemId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Brings back the own modules that an assignment or a move removed.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="itemId">The work item id.</param>
    /// <param name="request">The former modules, with the versions of the answer that removed them.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>Every item whose own module changed. Those that are missing in it were skipped.</returns>
    [HttpPut("{itemId:guid}/module/restore")]
    [RequiresIdempotencyKey]
    [EndpointName("RestoreProjectWorkItemModules")]
    [EndpointSummary("Undo the assignment of a work item to a module")]
    [ProducesResponseType<WorkItemModuleChangesModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<WorkItemModuleChangesModel> RestoreModulesAsync(Guid projectId, Guid itemId, RestoreWorkItemModulesRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<RestoreProjectWorkItemModulesCommand, WorkItemModuleChangesModel>(new RestoreProjectWorkItemModulesCommand(projectId, itemId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);
}
