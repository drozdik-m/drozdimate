using System.Net.Mime;
using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Api.Projects.Estimation;
using Drozdimate.Business.Api.Projects.Export;
using Drozdimate.Business.Projects;
using Drozdimate.Business.Projects.Export;
using Drozdimate.Server.Authentication;
using MartinDrozdik.DDD.Mediator;
using Microsoft.AspNetCore.Mvc;

namespace Drozdimate.Server.Projects;

/// <summary>
/// The <c>/api/projects</c> endpoints: the signed-in person's projects (contracts/http-api.md of feature 003).
/// </summary>
/// <remarks>
/// A project the signed-in person is not a member of answers 404, as if it did not exist: <c>AppDomainContext</c> hides it from every action.
/// </remarks>
/// <param name="mediator">Sends the commands and queries.</param>
[Route("api/projects")]
[Tags("Projects")]
public class ProjectsController(IMediator mediator) : ApiControllerBase
{
    private const string GetActionName = "Get";

    /// <summary>
    /// Lists the signed-in person's projects.
    /// </summary>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The projects by name (case-insensitive), then id; empty when there are none.</returns>
    [HttpGet]
    [EndpointName("GetProjectList")]
    [EndpointSummary("My projects")]
    [ProducesResponseType<IReadOnlyList<ProjectListModel>>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<IReadOnlyList<ProjectListModel>> GetListAsync(CancellationToken cancellationToken)
        => mediator.SendQuery<GetProjectListQuery, IReadOnlyList<ProjectListModel>>(new GetProjectListQuery(), cancellationToken);

    /// <summary>
    /// Creates a project with the signed-in person as its only member.
    /// </summary>
    /// <param name="request">The name.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The new project, with its address in <c>Location</c>.</returns>
    [HttpPost]
    [EndpointName("CreateProject")]
    [EndpointSummary("Create a project")]
    [ProducesResponseType<ProjectModel>(StatusCodes.Status201Created, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public async Task<ActionResult<ProjectModel>> CreateAsync(CreateProjectRequest request, CancellationToken cancellationToken)
    {
        var project = await mediator.SendCommand<CreateProjectCommand, ProjectModel>(new CreateProjectCommand(CurrentUserId, request), cancellationToken);

        // MVC drops the Async suffix from action names, so nameof(GetAsync) would match no action
        return CreatedAtAction(GetActionName, new { id = project.Id }, project);
    }

    /// <summary>
    /// Gets one of the signed-in person's projects.
    /// </summary>
    /// <param name="id">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project with its current version.</returns>
    [HttpGet("{id:guid}")]
    [EndpointName("GetProject")]
    [EndpointSummary("One project")]
    [ProducesResponseType<ProjectModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectModel> GetAsync(Guid id, CancellationToken cancellationToken)
        => mediator.SendQuery<GetProjectQuery, ProjectModel>(new GetProjectQuery(id), cancellationToken);

    /// <summary>
    /// Reads everything an export of a project can contain. The browser decides which parts to show.
    /// </summary>
    /// <param name="id">The project id.</param>
    /// <param name="documents">Whether the current documents come with their contents.</param>
    /// <param name="variantId">The variant whose entries count. Without one, all work does.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The stored content with the numbers of the summary.</returns>
    [HttpGet("{id:guid}/export")]
    [EndpointName("GetProjectExport")]
    [EndpointSummary("Everything an export of a project can contain")]
    [ProducesResponseType<ProjectExportModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectExportModel> GetExportAsync(Guid id, [FromQuery] bool documents, [FromQuery] Guid? variantId, CancellationToken cancellationToken)
        => mediator.SendQuery<GetProjectExportQuery, ProjectExportModel>(new GetProjectExportQuery(id, documents, variantId), cancellationToken);

    /// <summary>
    /// Deletes one of the signed-in person's projects, for every member.
    /// </summary>
    /// <param name="id">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>No content.</returns>
    [HttpDelete("{id:guid}")]
    [EndpointName("DeleteProject")]
    [EndpointSummary("Delete a project")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public async Task<NoContentResult> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        await mediator.SendCommand(new DeleteProjectCommand(id), cancellationToken);
        return NoContent();
    }

    /// <summary>
    /// Renames one of the signed-in person's projects.
    /// </summary>
    /// <param name="id">The project id.</param>
    /// <param name="request">The name and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project with the new name and its new version.</returns>
    [HttpPut("{id:guid}/name")]
    [EndpointName("RenameProject")]
    [EndpointSummary("Rename a project")]
    [ProducesResponseType<ProjectModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectModel> RenameAsync(Guid id, RenameProjectRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<RenameProjectCommand, ProjectModel>(new RenameProjectCommand(id, request), cancellationToken);

    /// <summary>
    /// Replaces the estimation settings of one of the signed-in person's projects.
    /// </summary>
    /// <param name="id">The project id.</param>
    /// <param name="request">The settings and the version they were edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project with the new settings and their new version.</returns>
    [HttpPut("{id:guid}/estimation-settings")]
    [EndpointName("UpdateProjectEstimationSettings")]
    [EndpointSummary("Edit a project's estimation settings")]
    [ProducesResponseType<ProjectModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectModel> UpdateEstimationSettingsAsync(Guid id, UpdateEstimationSettingsRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<UpdateProjectEstimationSettingsCommand, ProjectModel>(new UpdateProjectEstimationSettingsCommand(id, request), cancellationToken);

    /// <summary>
    /// Changes the warranty of one of the signed-in person's projects.
    /// </summary>
    /// <param name="id">The project id.</param>
    /// <param name="request">The warranty and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project with the new warranty and its new version.</returns>
    [HttpPut("{id:guid}/warranty")]
    [EndpointName("UpdateProjectWarranty")]
    [EndpointSummary("Edit a project's warranty")]
    [ProducesResponseType<ProjectModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectModel> UpdateWarrantyAsync(Guid id, UpdateProjectWarrantyRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<UpdateProjectWarrantyCommand, ProjectModel>(new UpdateProjectWarrantyCommand(id, request), cancellationToken);
}
