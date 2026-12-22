using System.Net.Mime;
using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Seeds.TestProject;
using Drozdimate.Server.Authentication;
using MartinDrozdik.DDD.Mediator;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Drozdimate.Server.Admin;

/// <summary>
/// The <c>/api/admin/seeds</c> endpoints: sample data that an administrator creates on demand, one action per seed (contracts/http-api.md of feature 006).
/// </summary>
/// <param name="mediator">Sends the commands.</param>
[Route("api/admin/seeds")]
[Authorize(Policy = Policies.Admin)]
[Tags("Administration")]
public class AdminSeedsController(IMediator mediator) : ApiControllerBase
{
    /// <summary>
    /// Creates a new "Test project" with the signed-in administrator as its only member.
    /// </summary>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The new project, with its address in <c>Location</c>.</returns>
    [HttpPost("test-project")]
    [EndpointName("SeedTestProject")]
    [EndpointSummary("Create a test project")]
    [ProducesResponseType<ProjectModel>(StatusCodes.Status201Created, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public async Task<ActionResult<ProjectModel>> SeedTestProjectAsync(CancellationToken cancellationToken)
    {
        var project = await mediator.SendCommand<SeedTestProjectCommand, ProjectModel>(new SeedTestProjectCommand(CurrentUserId), cancellationToken);

        // The action of ProjectsController; MVC drops the Async suffix from action names
        return CreatedAtAction("Get", "Projects", new { id = project.Id }, project);
    }
}
