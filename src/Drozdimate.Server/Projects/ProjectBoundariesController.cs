using System.Net.Mime;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Projects.Boundaries;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Idempotency;
using MartinDrozdik.DDD.Mediator;
using Microsoft.AspNetCore.Mvc;

namespace Drozdimate.Server.Projects;

/// <summary>
/// The <c>/api/projects/{projectId}/boundaries</c> endpoints: the constraints, assumptions and exclusions of one of the signed-in person's projects (contracts/http-api.md of features 010 and 011).
/// </summary>
/// <remarks>
/// A project the signed-in person is not a member of answers 404, as if it did not exist: <c>AppDomainContext</c> hides it from every action.
/// Changes answer with the created or changed boundaries only. Others whose position shifted are not listed; the caller shifts them itself.
/// Changes need an <see cref="IdempotencyKeyHeader"/>, so a request whose answer got lost can be sent again.
/// </remarks>
/// <param name="mediator">Sends the commands and queries.</param>
[Route("api/projects/{projectId:guid}/boundaries")]
[Tags("Project boundaries")]
public class ProjectBoundariesController(IMediator mediator) : ApiControllerBase
{
    /// <summary>
    /// Lists the boundaries of one of the signed-in person's projects.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>All boundaries, ordered by type and position.</returns>
    [HttpGet]
    [EndpointName("GetProjectBoundaries")]
    [EndpointSummary("The boundaries of a project")]
    [ProducesResponseType<ProjectBoundariesModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectBoundariesModel> GetListAsync(Guid projectId, CancellationToken cancellationToken)
        => mediator.SendQuery<GetProjectBoundariesQuery, ProjectBoundariesModel>(new GetProjectBoundariesQuery(projectId), cancellationToken);

    /// <summary>
    /// Adds boundaries of one type after its last one, all of them or none.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="request">The type and the texts.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The new boundaries.</returns>
    [HttpPost]
    [RequiresIdempotencyKey]
    [EndpointName("AddProjectBoundaries")]
    [EndpointSummary("Add boundaries")]
    [ProducesResponseType<ProjectBoundariesModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectBoundariesModel> AddAsync(Guid projectId, AddProjectBoundariesRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<AddProjectBoundariesCommand, ProjectBoundariesModel>(new AddProjectBoundariesCommand(projectId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Replaces the text of a boundary.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="boundaryId">The boundary id.</param>
    /// <param name="request">The text and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The boundary, with its new version.</returns>
    [HttpPut("{boundaryId:guid}/text")]
    [RequiresIdempotencyKey]
    [EndpointName("ChangeProjectBoundaryText")]
    [EndpointSummary("Change the text of a boundary")]
    [ProducesResponseType<ProjectBoundaryModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectBoundaryModel> ChangeTextAsync(Guid projectId, Guid boundaryId, ChangeProjectBoundaryTextRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<ChangeProjectBoundaryTextCommand, ProjectBoundaryModel>(new ChangeProjectBoundaryTextCommand(projectId, boundaryId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Replaces the description of a boundary.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="boundaryId">The boundary id.</param>
    /// <param name="request">The description and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The boundary, with its new version.</returns>
    [HttpPut("{boundaryId:guid}/description")]
    [RequiresIdempotencyKey]
    [EndpointName("DescribeProjectBoundary")]
    [EndpointSummary("Change the description of a boundary")]
    [ProducesResponseType<ProjectBoundaryModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectBoundaryModel> DescribeAsync(Guid projectId, Guid boundaryId, DescribeProjectBoundaryRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<DescribeProjectBoundaryCommand, ProjectBoundaryModel>(new DescribeProjectBoundaryCommand(projectId, boundaryId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Chooses or removes the document a boundary comes from.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="boundaryId">The boundary id.</param>
    /// <param name="request">The document, or none, and the version of the boundary the person saw.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The boundary, with its new version.</returns>
    [HttpPut("{boundaryId:guid}/source")]
    [RequiresIdempotencyKey]
    [EndpointName("SetProjectBoundarySource")]
    [EndpointSummary("Change the source of a boundary")]
    [ProducesResponseType<ProjectBoundaryModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectBoundaryModel> SetSourceAsync(Guid projectId, Guid boundaryId, SetProjectBoundarySourceRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<SetProjectBoundarySourceCommand, ProjectBoundaryModel>(new SetProjectBoundarySourceCommand(projectId, boundaryId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Moves a boundary within its type or into another one.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="boundaryId">The boundary id.</param>
    /// <param name="request">The new place, relative to a neighbor.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The moved boundary.</returns>
    [HttpPut("{boundaryId:guid}/place")]
    [RequiresIdempotencyKey]
    [EndpointName("MoveProjectBoundary")]
    [EndpointSummary("Move a boundary")]
    [ProducesResponseType<ProjectBoundaryModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectBoundaryModel> MoveAsync(Guid projectId, Guid boundaryId, MoveProjectBoundaryRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<MoveProjectBoundaryCommand, ProjectBoundaryModel>(new MoveProjectBoundaryCommand(projectId, boundaryId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Makes a boundary the last one of another type.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="boundaryId">The boundary id.</param>
    /// <param name="request">The new type.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The moved boundary.</returns>
    [HttpPut("{boundaryId:guid}/type")]
    [RequiresIdempotencyKey]
    [EndpointName("ChangeProjectBoundaryType")]
    [EndpointSummary("Change the type of a boundary")]
    [ProducesResponseType<ProjectBoundaryModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectBoundaryModel> ChangeTypeAsync(Guid projectId, Guid boundaryId, ChangeProjectBoundaryTypeRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<ChangeProjectBoundaryTypeCommand, ProjectBoundaryModel>(new ChangeProjectBoundaryTypeCommand(projectId, boundaryId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Copies a boundary with its text, description and source, directly after it.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="boundaryId">The boundary id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The copy.</returns>
    [HttpPost("{boundaryId:guid}/duplicate")]
    [RequiresIdempotencyKey]
    [EndpointName("DuplicateProjectBoundary")]
    [EndpointSummary("Duplicate a boundary")]
    [ProducesResponseType<ProjectBoundaryModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectBoundaryModel> DuplicateAsync(Guid projectId, Guid boundaryId, CancellationToken cancellationToken)
        => mediator.SendCommand<DuplicateProjectBoundaryCommand, ProjectBoundaryModel>(new DuplicateProjectBoundaryCommand(projectId, boundaryId, CurrentUserId, IdempotencyKeyHeader.Read(Request)), cancellationToken);

    /// <summary>
    /// Deletes a boundary.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="boundaryId">The boundary id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>What a restore needs to undo the delete.</returns>
    [HttpDelete("{boundaryId:guid}")]
    [RequiresIdempotencyKey]
    [EndpointName("DeleteProjectBoundary")]
    [EndpointSummary("Delete a boundary")]
    [ProducesResponseType<DeletedProjectBoundaryModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<DeletedProjectBoundaryModel> DeleteAsync(Guid projectId, Guid boundaryId, CancellationToken cancellationToken)
        => mediator.SendCommand<DeleteProjectBoundaryCommand, DeletedProjectBoundaryModel>(new DeleteProjectBoundaryCommand(projectId, boundaryId, CurrentUserId, IdempotencyKeyHeader.Read(Request)), cancellationToken);

    /// <summary>
    /// Puts a deleted boundary back, as a new one with a new id.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="request">The answer of the delete.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The new boundary, and whether its source is gone.</returns>
    [HttpPost("restore")]
    [RequiresIdempotencyKey]
    [EndpointName("RestoreProjectBoundary")]
    [EndpointSummary("Undo the deletion of a boundary")]
    [ProducesResponseType<RestoredProjectBoundaryModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<RestoredProjectBoundaryModel> RestoreAsync(Guid projectId, RestoreProjectBoundaryRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<RestoreProjectBoundaryCommand, RestoredProjectBoundaryModel>(new RestoreProjectBoundaryCommand(projectId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Sets or removes the own module of a boundary.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="boundaryId">The boundary id.</param>
    /// <param name="request">The module, or none, and the version of the module it replaces.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The boundary, with the new version of its module.</returns>
    [HttpPut("{boundaryId:guid}/module")]
    [RequiresIdempotencyKey]
    [EndpointName("AssignProjectBoundaryToModule")]
    [EndpointSummary("Assign a boundary to a module")]
    [ProducesResponseType<ProjectBoundaryModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectBoundaryModel> AssignAsync(Guid projectId, Guid boundaryId, AssignModuleRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<AssignProjectBoundaryToModuleCommand, ProjectBoundaryModel>(new AssignProjectBoundaryToModuleCommand(projectId, boundaryId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);
}
