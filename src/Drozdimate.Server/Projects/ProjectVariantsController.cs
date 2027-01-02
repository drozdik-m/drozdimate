using System.Net.Mime;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Projects.Variants;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Idempotency;
using MartinDrozdik.DDD.Mediator;
using Microsoft.AspNetCore.Mvc;

namespace Drozdimate.Server.Projects;

/// <summary>
/// The <c>/api/projects/{projectId}/variants</c> endpoints: the variants of one of the signed-in person's projects (contracts/http-api.md of feature 018).
/// </summary>
/// <remarks>
/// A project the signed-in person is not a member of answers 404, as if it did not exist: <c>AppDomainContext</c> hides it from every action.
/// Changes answer with the changed variant only. Variants whose position shifted are not listed; the caller shifts them itself.
/// Changes need an <see cref="IdempotencyKeyHeader"/>, so a request whose answer got lost can be sent again.
/// </remarks>
/// <param name="mediator">Sends the commands and queries.</param>
[Route("api/projects/{projectId:guid}/variants")]
[Tags("Project variants")]
public class ProjectVariantsController(IMediator mediator) : ApiControllerBase
{
    /// <summary>
    /// Lists the variants of one of the signed-in person's projects.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>All variants, ordered by position.</returns>
    [HttpGet]
    [EndpointName("GetProjectVariants")]
    [EndpointSummary("The variants of a project")]
    [ProducesResponseType<ProjectVariantsModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectVariantsModel> GetListAsync(Guid projectId, CancellationToken cancellationToken)
        => mediator.SendQuery<GetProjectVariantsQuery, ProjectVariantsModel>(new GetProjectVariantsQuery(projectId), cancellationToken);

    /// <summary>
    /// Adds a variant after the last one.
    /// </summary>
    /// <remarks>
    /// Answers 200 rather than 201: there is no single-variant resource for a <c>Location</c>.
    /// </remarks>
    /// <param name="projectId">The project id.</param>
    /// <param name="request">The name.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The new variant, without a module.</returns>
    [HttpPost]
    [RequiresIdempotencyKey]
    [EndpointName("AddProjectVariant")]
    [EndpointSummary("Add a variant")]
    [ProducesResponseType<ProjectVariantModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectVariantModel> AddAsync(Guid projectId, AddProjectVariantRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<AddProjectVariantCommand, ProjectVariantModel>(new AddProjectVariantCommand(projectId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Renames a variant.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="variantId">The variant id.</param>
    /// <param name="request">The name and the version it was edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The variant, with its new version.</returns>
    [HttpPut("{variantId:guid}/name")]
    [RequiresIdempotencyKey]
    [EndpointName("RenameProjectVariant")]
    [EndpointSummary("Rename a variant")]
    [ProducesResponseType<ProjectVariantModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectVariantModel> RenameAsync(Guid projectId, Guid variantId, RenameProjectVariantRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<RenameProjectVariantCommand, ProjectVariantModel>(new RenameProjectVariantCommand(projectId, variantId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Adds a module to a variant or removes it. Asking for what is already so changes nothing.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="variantId">The variant id.</param>
    /// <param name="moduleId">The module id.</param>
    /// <param name="request">Whether the variant contains the module afterwards.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The variant.</returns>
    [HttpPut("{variantId:guid}/modules/{moduleId:guid}")]
    [RequiresIdempotencyKey]
    [EndpointName("IncludeModuleInVariant")]
    [EndpointSummary("Add a module to a variant or remove it")]
    [ProducesResponseType<ProjectVariantModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectVariantModel> IncludeModuleAsync(Guid projectId, Guid variantId, Guid moduleId, IncludeModuleRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<IncludeModuleInVariantCommand, ProjectVariantModel>(new IncludeModuleInVariantCommand(projectId, variantId, moduleId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Moves a variant in the list.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="variantId">The variant id.</param>
    /// <param name="request">The new place, relative to a neighbor.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The moved variant.</returns>
    [HttpPut("{variantId:guid}/place")]
    [RequiresIdempotencyKey]
    [EndpointName("MoveProjectVariant")]
    [EndpointSummary("Move a variant")]
    [ProducesResponseType<ProjectVariantModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectVariantModel> MoveAsync(Guid projectId, Guid variantId, MoveProjectVariantRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<MoveProjectVariantCommand, ProjectVariantModel>(new MoveProjectVariantCommand(projectId, variantId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Copies a variant with its modules, directly after it.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="variantId">The variant id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The copy, with the next free name.</returns>
    [HttpPost("{variantId:guid}/duplicate")]
    [RequiresIdempotencyKey]
    [EndpointName("DuplicateProjectVariant")]
    [EndpointSummary("Duplicate a variant")]
    [ProducesResponseType<ProjectVariantModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectVariantModel> DuplicateAsync(Guid projectId, Guid variantId, CancellationToken cancellationToken)
        => mediator.SendCommand<DuplicateProjectVariantCommand, ProjectVariantModel>(new DuplicateProjectVariantCommand(projectId, variantId, CurrentUserId, IdempotencyKeyHeader.Read(Request)), cancellationToken);

    /// <summary>
    /// Deletes a variant. Its modules and all work stay.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="variantId">The variant id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>No content.</returns>
    [HttpDelete("{variantId:guid}")]
    [RequiresIdempotencyKey]
    [EndpointName("DeleteProjectVariant")]
    [EndpointSummary("Delete a variant")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public async Task<NoContentResult> DeleteAsync(Guid projectId, Guid variantId, CancellationToken cancellationToken)
    {
        await mediator.SendCommand<DeleteProjectVariantCommand, Guid>(new DeleteProjectVariantCommand(projectId, variantId, CurrentUserId, IdempotencyKeyHeader.Read(Request)), cancellationToken);
        return NoContent();
    }
}
