using System.Net.Mime;
using Drozdimate.Business.Api.Projects.Areas;
using Drozdimate.Business.Projects.Areas;
using Drozdimate.Server.Authentication;
using MartinDrozdik.DDD.Mediator;
using Microsoft.AspNetCore.Mvc;

namespace Drozdimate.Server.Projects;

/// <summary>
/// The <c>/api/projects/{projectId}/areas</c> endpoints: the areas of one of the signed-in person's projects (contracts/http-api.md of feature 004).
/// </summary>
/// <remarks>
/// Every action acts for <see cref="ApiControllerBase.CurrentUserId"/>. A project the person is not a member of answers 404, as if it did not exist.
/// Every action answers with the whole area list, so the caller always holds the current list version.
/// </remarks>
/// <param name="mediator">Sends the commands and queries.</param>
[Route("api/projects/{projectId:guid}/areas")]
[Tags("Project areas")]
public class ProjectAreasController(IMediator mediator) : ApiControllerBase
{
    /// <summary>
    /// Lists the areas of one of the signed-in person's projects.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The areas in their order, with the list version and the share total; no items for a new project.</returns>
    [HttpGet]
    [EndpointName("GetProjectAreas")]
    [EndpointSummary("The areas of a project")]
    [ProducesResponseType<ProjectAreasModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectAreasModel> GetListAsync(Guid projectId, CancellationToken cancellationToken)
        => mediator.SendQuery<GetProjectAreasQuery, ProjectAreasModel>(new GetProjectAreasQuery(projectId, CurrentUserId), cancellationToken);

    /// <summary>
    /// Gives a project without areas its first areas at once, such as those of a template. The server stores all the areas or none.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="request">The areas in the order they get.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The areas in the request's order, positions 1 to n, with the new list version.</returns>
    [HttpPost("setup")]
    [EndpointName("SetUpProjectAreas")]
    [EndpointSummary("Set up the first areas of a project")]
    [ProducesResponseType<ProjectAreasModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectAreasModel> SetUpAsync(Guid projectId, SetUpProjectAreasRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<SetUpProjectAreasCommand, ProjectAreasModel>(new SetUpProjectAreasCommand(projectId, CurrentUserId, request), cancellationToken);

    /// <summary>
    /// Adds one area at the end of a project's areas.
    /// </summary>
    /// <remarks>
    /// Answers 200 with the list rather than 201: there is no single-area resource for a <c>Location</c>.
    /// </remarks>
    /// <param name="projectId">The project id.</param>
    /// <param name="request">The new area's content.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The areas, the new one last, with the new list version.</returns>
    [HttpPost]
    [EndpointName("AddProjectArea")]
    [EndpointSummary("Add an area to a project")]
    [ProducesResponseType<ProjectAreasModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectAreasModel> AddAsync(Guid projectId, ProjectAreaContentRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<AddProjectAreaCommand, ProjectAreasModel>(new AddProjectAreaCommand(projectId, CurrentUserId, request), cancellationToken);

    /// <summary>
    /// Saves one area: its name, description and share at once.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="areaId">The area id.</param>
    /// <param name="request">The area's content and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The areas, with the area's new version and the new list version.</returns>
    [HttpPut("{areaId:guid}")]
    [EndpointName("UpdateProjectArea")]
    [EndpointSummary("Save an area of a project")]
    [ProducesResponseType<ProjectAreasModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectAreasModel> UpdateAsync(Guid projectId, Guid areaId, UpdateProjectAreaRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<UpdateProjectAreaCommand, ProjectAreasModel>(new UpdateProjectAreaCommand(projectId, areaId, CurrentUserId, request), cancellationToken);

    /// <summary>
    /// Deletes one area with its work items; the later areas move up by one.
    /// </summary>
    /// <remarks>
    /// Answers 200 with the list rather than 204, so the caller gets the new list version.
    /// </remarks>
    /// <param name="projectId">The project id.</param>
    /// <param name="areaId">The area id.</param>
    /// <param name="version">The area version the person saw; a missing one answers 400.</param>
    /// <param name="workItemCount">How many work items the person agreed to delete with the area. With more in the area, the request answers 409 and deletes nothing.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The remaining areas, with the new list version.</returns>
    [HttpDelete("{areaId:guid}")]
    [EndpointName("DeleteProjectArea")]
    [EndpointSummary("Delete an area of a project")]
    [ProducesResponseType<ProjectAreasModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectAreasModel> DeleteAsync(Guid projectId, Guid areaId, [FromQuery] Guid version, [FromQuery] int workItemCount, CancellationToken cancellationToken)
        => mediator.SendCommand<DeleteProjectAreaCommand, ProjectAreasModel>(new DeleteProjectAreaCommand(projectId, areaId, CurrentUserId, version, workItemCount), cancellationToken);

    /// <summary>
    /// Moves one area to another position; the areas in between shift by one.
    /// </summary>
    /// <remarks>
    /// Moving an area to the position it has changes nothing, so the list version stays the same.
    /// </remarks>
    /// <param name="projectId">The project id.</param>
    /// <param name="areaId">The area id.</param>
    /// <param name="request">The new position and the list version it was chosen in.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The areas in the new order, with the new list version.</returns>
    [HttpPut("{areaId:guid}/position")]
    [EndpointName("MoveProjectArea")]
    [EndpointSummary("Move an area of a project")]
    [ProducesResponseType<ProjectAreasModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectAreasModel> MoveAsync(Guid projectId, Guid areaId, MoveProjectAreaRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<MoveProjectAreaCommand, ProjectAreasModel>(new MoveProjectAreaCommand(projectId, areaId, CurrentUserId, request), cancellationToken);
}
