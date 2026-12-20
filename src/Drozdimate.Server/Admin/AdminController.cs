using System.Net.Mime;
using Drozdimate.Business.Api.Users;
using Drozdimate.Business.Users;
using Drozdimate.Server.Authentication;
using MartinDrozdik.DDD.Mediator;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Drozdimate.Server.Admin;

/// <summary>
/// The <c>/api/admin</c> endpoints, for people with the <c>admin</c> role (on top of the <c>user</c> role of <see cref="ApiControllerBase"/>).
/// </summary>
/// <param name="mediator">Sends the queries.</param>
[Route("api/admin")]
[Authorize(Policy = Policies.Admin)]
[Tags("Administration")]
public class AdminController(IMediator mediator) : ApiControllerBase
{
    /// <summary>
    /// Gets the figures for the administration page.
    /// </summary>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The figures.</returns>
    [HttpGet("summary")]
    [EndpointName("GetAdminSummary")]
    [EndpointSummary("Figures for the administration page")]
    [ProducesResponseType<AdminSummaryModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<AdminSummaryModel> GetSummaryAsync(CancellationToken cancellationToken)
        => mediator.SendQuery<GetAdminSummaryQuery, AdminSummaryModel>(new GetAdminSummaryQuery(), cancellationToken);
}
