using System.Net.Mime;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Projects.Variants;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Idempotency;
using MartinDrozdik.DDD.Mediator;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace Drozdimate.Server.Projects;

/// <summary>
/// The <c>/api/projects/{projectId}/modules</c> endpoints: the modules of one of the signed-in person's projects (contracts/http-api.md of feature 018).
/// </summary>
/// <remarks>
/// A project the signed-in person is not a member of answers 404, as if it did not exist: <c>AppDomainContext</c> hides it from every action.
/// Changes answer with the changed module only. Modules whose position shifted are not listed; the caller shifts them itself.
/// Changes need an <see cref="IdempotencyKeyHeader"/>, so a request whose answer got lost can be sent again.
/// </remarks>
/// <param name="mediator">Sends the commands and queries.</param>
[Route("api/projects/{projectId:guid}/modules")]
[Tags("Project modules")]
public class ProjectModulesController(IMediator mediator) : ApiControllerBase
{
    /// <summary>
    /// Lists the modules of one of the signed-in person's projects.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>All modules, ordered by position.</returns>
    [HttpGet]
    [EndpointName("GetProjectModules")]
    [EndpointSummary("The modules of a project")]
    [ProducesResponseType<ProjectModulesModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectModulesModel> GetListAsync(Guid projectId, CancellationToken cancellationToken)
        => mediator.SendQuery<GetProjectModulesQuery, ProjectModulesModel>(new GetProjectModulesQuery(projectId), cancellationToken);

    /// <summary>
    /// Adds a module after the last one.
    /// </summary>
    /// <remarks>
    /// Answers 200 rather than 201: there is no single-module resource for a <c>Location</c>.
    /// </remarks>
    /// <param name="projectId">The project id.</param>
    /// <param name="request">The name.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The new module, with the color the server picked.</returns>
    [HttpPost]
    [RequiresIdempotencyKey]
    [EndpointName("AddProjectModule")]
    [EndpointSummary("Add a module")]
    [ProducesResponseType<ProjectModuleModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectModuleModel> AddAsync(Guid projectId, AddProjectModuleRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<AddProjectModuleCommand, ProjectModuleModel>(new AddProjectModuleCommand(projectId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Renames a module.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="moduleId">The module id.</param>
    /// <param name="request">The name and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The module, with its new version.</returns>
    [HttpPut("{moduleId:guid}/name")]
    [RequiresIdempotencyKey]
    [EndpointName("RenameProjectModule")]
    [EndpointSummary("Rename a module")]
    [ProducesResponseType<ProjectModuleModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectModuleModel> RenameAsync(Guid projectId, Guid moduleId, RenameProjectModuleRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<RenameProjectModuleCommand, ProjectModuleModel>(new RenameProjectModuleCommand(projectId, moduleId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Replaces the description of a module.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="moduleId">The module id.</param>
    /// <param name="request">The description and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The module, with its new version.</returns>
    [HttpPut("{moduleId:guid}/description")]
    [RequiresIdempotencyKey]
    [EndpointName("DescribeProjectModule")]
    [EndpointSummary("Change the description of a module")]
    [ProducesResponseType<ProjectModuleModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectModuleModel> DescribeAsync(Guid projectId, Guid moduleId, DescribeProjectModuleRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<DescribeProjectModuleCommand, ProjectModuleModel>(new DescribeProjectModuleCommand(projectId, moduleId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Replaces the color of a module.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="moduleId">The module id.</param>
    /// <param name="request">The color and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The module, with its new version.</returns>
    [HttpPut("{moduleId:guid}/color")]
    [RequiresIdempotencyKey]
    [EndpointName("RecolorProjectModule")]
    [EndpointSummary("Change the color of a module")]
    [ProducesResponseType<ProjectModuleModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectModuleModel> RecolorAsync(Guid projectId, Guid moduleId, RecolorProjectModuleRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<RecolorProjectModuleCommand, ProjectModuleModel>(new RecolorProjectModuleCommand(projectId, moduleId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Moves a module in the list.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="moduleId">The module id.</param>
    /// <param name="request">The new place, relative to a neighbor.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The moved module.</returns>
    [HttpPut("{moduleId:guid}/place")]
    [RequiresIdempotencyKey]
    [EndpointName("MoveProjectModule")]
    [EndpointSummary("Move a module")]
    [ProducesResponseType<ProjectModuleModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectModuleModel> MoveAsync(Guid projectId, Guid moduleId, MoveProjectModuleRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<MoveProjectModuleCommand, ProjectModuleModel>(new MoveProjectModuleCommand(projectId, moduleId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Deletes a module. Its work items, risks and boundaries stay and lose the module.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="moduleId">The module id.</param>
    /// <param name="workItems">How many work items the person agreed to take the module from. The delete is refused when there are more by now.</param>
    /// <param name="risks">The same for risks.</param>
    /// <param name="boundaries">The same for boundaries.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>No content.</returns>
    [HttpDelete("{moduleId:guid}")]
    [RequiresIdempotencyKey]
    [EndpointName("DeleteProjectModule")]
    [EndpointSummary("Delete a module")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public async Task<NoContentResult> DeleteAsync(
        Guid projectId,
        Guid moduleId,
        [FromQuery, BindRequired] int workItems,
        [FromQuery, BindRequired] int risks,
        [FromQuery, BindRequired] int boundaries,
        CancellationToken cancellationToken)
    {
        await mediator.SendCommand<DeleteProjectModuleCommand, Guid>(new DeleteProjectModuleCommand(projectId, moduleId, CurrentUserId, IdempotencyKeyHeader.Read(Request), workItems, risks, boundaries), cancellationToken);
        return NoContent();
    }
}
