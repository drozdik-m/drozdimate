using System.Net.Mime;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Projects.Risks;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Idempotency;
using MartinDrozdik.DDD.Mediator;
using Microsoft.AspNetCore.Mvc;

namespace Drozdimate.Server.Projects;

/// <summary>
/// The <c>/api/projects/{projectId}/risks</c> endpoints: the risks of one of the signed-in person's projects (contracts/http-api.md of feature 012).
/// </summary>
/// <remarks>
/// A project the signed-in person is not a member of answers 404, as if it did not exist: <c>AppDomainContext</c> hides it from every action.
/// Changes answer with the created or changed risks only. Others whose position shifted are not listed; the caller shifts them itself.
/// Changes need an <see cref="IdempotencyKeyHeader"/>, so a request whose answer got lost can be sent again.
/// </remarks>
/// <param name="mediator">Sends the commands and queries.</param>
[Route("api/projects/{projectId:guid}/risks")]
[Tags("Project risks")]
public class ProjectRisksController(IMediator mediator) : ApiControllerBase
{
    /// <summary>
    /// Lists the risks of one of the signed-in person's projects.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>All risks, ordered by position.</returns>
    [HttpGet]
    [EndpointName("GetProjectRisks")]
    [EndpointSummary("The risks of a project")]
    [ProducesResponseType<ProjectRisksModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectRisksModel> GetListAsync(Guid projectId, CancellationToken cancellationToken)
        => mediator.SendQuery<GetProjectRisksQuery, ProjectRisksModel>(new GetProjectRisksQuery(projectId), cancellationToken);

    /// <summary>
    /// Adds risks after the last one, all of them or none.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="request">The texts.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The new risks.</returns>
    [HttpPost]
    [RequiresIdempotencyKey]
    [EndpointName("AddProjectRisks")]
    [EndpointSummary("Add risks")]
    [ProducesResponseType<ProjectRisksModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectRisksModel> AddAsync(Guid projectId, AddProjectRisksRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<AddProjectRisksCommand, ProjectRisksModel>(new AddProjectRisksCommand(projectId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Replaces the text of a risk.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="riskId">The risk id.</param>
    /// <param name="request">The text and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The risk, with its new version.</returns>
    [HttpPut("{riskId:guid}/text")]
    [RequiresIdempotencyKey]
    [EndpointName("ChangeProjectRiskText")]
    [EndpointSummary("Change the text of a risk")]
    [ProducesResponseType<ProjectRiskModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectRiskModel> ChangeTextAsync(Guid projectId, Guid riskId, ChangeProjectRiskTextRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<ChangeProjectRiskTextCommand, ProjectRiskModel>(new ChangeProjectRiskTextCommand(projectId, riskId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Replaces the description of a risk.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="riskId">The risk id.</param>
    /// <param name="request">The description and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The risk, with its new version.</returns>
    [HttpPut("{riskId:guid}/description")]
    [RequiresIdempotencyKey]
    [EndpointName("DescribeProjectRisk")]
    [EndpointSummary("Change the description of a risk")]
    [ProducesResponseType<ProjectRiskModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectRiskModel> DescribeAsync(Guid projectId, Guid riskId, DescribeProjectRiskRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<DescribeProjectRiskCommand, ProjectRiskModel>(new DescribeProjectRiskCommand(projectId, riskId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Sets or removes the rating of a risk.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="riskId">The risk id.</param>
    /// <param name="request">The rating and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The risk, with its new version.</returns>
    [HttpPut("{riskId:guid}/rating")]
    [RequiresIdempotencyKey]
    [EndpointName("RateProjectRisk")]
    [EndpointSummary("Change the rating of a risk")]
    [ProducesResponseType<ProjectRiskModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectRiskModel> RateAsync(Guid projectId, Guid riskId, RateProjectRiskRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<RateProjectRiskCommand, ProjectRiskModel>(new RateProjectRiskCommand(projectId, riskId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Sets or removes the impact in man-hours of a risk.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="riskId">The risk id.</param>
    /// <param name="request">The impact in man-hours and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The risk, with its new version.</returns>
    [HttpPut("{riskId:guid}/impact-mh")]
    [RequiresIdempotencyKey]
    [EndpointName("SetProjectRiskImpactMh")]
    [EndpointSummary("Change the impact in man-hours of a risk")]
    [ProducesResponseType<ProjectRiskModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectRiskModel> SetImpactMhAsync(Guid projectId, Guid riskId, SetProjectRiskImpactMhRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<SetProjectRiskImpactMhCommand, ProjectRiskModel>(new SetProjectRiskImpactMhCommand(projectId, riskId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Sets or removes the response of a risk.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="riskId">The risk id.</param>
    /// <param name="request">The response and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The risk, with its new version.</returns>
    [HttpPut("{riskId:guid}/response")]
    [RequiresIdempotencyKey]
    [EndpointName("RespondToProjectRisk")]
    [EndpointSummary("Change the response of a risk")]
    [ProducesResponseType<ProjectRiskModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectRiskModel> RespondAsync(Guid projectId, Guid riskId, RespondToProjectRiskRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<RespondToProjectRiskCommand, ProjectRiskModel>(new RespondToProjectRiskCommand(projectId, riskId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Replaces the note about the response of a risk.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="riskId">The risk id.</param>
    /// <param name="request">The note about the response and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The risk, with its new version.</returns>
    [HttpPut("{riskId:guid}/response-note")]
    [RequiresIdempotencyKey]
    [EndpointName("NoteProjectRiskResponse")]
    [EndpointSummary("Change the note about the response of a risk")]
    [ProducesResponseType<ProjectRiskModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectRiskModel> NoteResponseAsync(Guid projectId, Guid riskId, NoteProjectRiskResponseRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<NoteProjectRiskResponseCommand, ProjectRiskModel>(new NoteProjectRiskResponseCommand(projectId, riskId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Sets or removes the linked work item of a risk.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="riskId">The risk id.</param>
    /// <param name="request">The linked work item and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The risk, with its new version.</returns>
    [HttpPut("{riskId:guid}/work-item")]
    [RequiresIdempotencyKey]
    [EndpointName("LinkProjectRiskToWorkItem")]
    [EndpointSummary("Change the linked work item of a risk")]
    [ProducesResponseType<ProjectRiskModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectRiskModel> LinkToWorkItemAsync(Guid projectId, Guid riskId, LinkProjectRiskToWorkItemRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<LinkProjectRiskToWorkItemCommand, ProjectRiskModel>(new LinkProjectRiskToWorkItemCommand(projectId, riskId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Sets or removes the linked boundary of a risk.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="riskId">The risk id.</param>
    /// <param name="request">The linked boundary and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The risk, with its new version.</returns>
    [HttpPut("{riskId:guid}/boundary")]
    [RequiresIdempotencyKey]
    [EndpointName("LinkProjectRiskToBoundary")]
    [EndpointSummary("Change the linked boundary of a risk")]
    [ProducesResponseType<ProjectRiskModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectRiskModel> LinkToBoundaryAsync(Guid projectId, Guid riskId, LinkProjectRiskToBoundaryRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<LinkProjectRiskToBoundaryCommand, ProjectRiskModel>(new LinkProjectRiskToBoundaryCommand(projectId, riskId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Moves a risk.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="riskId">The risk id.</param>
    /// <param name="request">The new place, relative to a neighbor.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The moved risk.</returns>
    [HttpPut("{riskId:guid}/place")]
    [RequiresIdempotencyKey]
    [EndpointName("MoveProjectRisk")]
    [EndpointSummary("Move a risk")]
    [ProducesResponseType<ProjectRiskModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectRiskModel> MoveAsync(Guid projectId, Guid riskId, MoveProjectRiskRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<MoveProjectRiskCommand, ProjectRiskModel>(new MoveProjectRiskCommand(projectId, riskId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Copies a risk with everything it has, directly after it.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="riskId">The risk id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The copy.</returns>
    [HttpPost("{riskId:guid}/duplicate")]
    [RequiresIdempotencyKey]
    [EndpointName("DuplicateProjectRisk")]
    [EndpointSummary("Duplicate a risk")]
    [ProducesResponseType<ProjectRiskModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectRiskModel> DuplicateAsync(Guid projectId, Guid riskId, CancellationToken cancellationToken)
        => mediator.SendCommand<DuplicateProjectRiskCommand, ProjectRiskModel>(new DuplicateProjectRiskCommand(projectId, riskId, CurrentUserId, IdempotencyKeyHeader.Read(Request)), cancellationToken);

    /// <summary>
    /// Deletes a risk.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="riskId">The risk id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>What a restore needs to undo the delete.</returns>
    [HttpDelete("{riskId:guid}")]
    [RequiresIdempotencyKey]
    [EndpointName("DeleteProjectRisk")]
    [EndpointSummary("Delete a risk")]
    [ProducesResponseType<DeletedProjectRiskModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<DeletedProjectRiskModel> DeleteAsync(Guid projectId, Guid riskId, CancellationToken cancellationToken)
        => mediator.SendCommand<DeleteProjectRiskCommand, DeletedProjectRiskModel>(new DeleteProjectRiskCommand(projectId, riskId, CurrentUserId, IdempotencyKeyHeader.Read(Request)), cancellationToken);

    /// <summary>
    /// Puts a deleted risk back, as a new one with a new id.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="request">The answer of the delete.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The new risk, and which of its links are gone.</returns>
    [HttpPost("restore")]
    [RequiresIdempotencyKey]
    [EndpointName("RestoreProjectRisk")]
    [EndpointSummary("Undo the deletion of a risk")]
    [ProducesResponseType<RestoredProjectRiskModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<RestoredProjectRiskModel> RestoreAsync(Guid projectId, RestoreProjectRiskRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<RestoreProjectRiskCommand, RestoredProjectRiskModel>(new RestoreProjectRiskCommand(projectId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Sets or removes the own module of a risk. A risk whose work item has a module follows that one and cannot have its own.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="riskId">The risk id.</param>
    /// <param name="request">The module, or none, and the version of the module it replaces.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The risk, with the new version of its module.</returns>
    [HttpPut("{riskId:guid}/module")]
    [RequiresIdempotencyKey]
    [EndpointName("AssignProjectRiskToModule")]
    [EndpointSummary("Assign a risk to a module")]
    [ProducesResponseType<ProjectRiskModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectRiskModel> AssignAsync(Guid projectId, Guid riskId, AssignModuleRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<AssignProjectRiskToModuleCommand, ProjectRiskModel>(new AssignProjectRiskToModuleCommand(projectId, riskId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);
}
