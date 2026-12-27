using System.Net.Mime;
using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Business.Projects.Documents;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Idempotency;
using MartinDrozdik.DDD.Mediator;
using Microsoft.AspNetCore.Mvc;

namespace Drozdimate.Server.Projects;

/// <summary>
/// The <c>/api/projects/{projectId}/documents</c> endpoints: the documents of one of the signed-in person's projects (contracts/http-api.md of feature 009).
/// </summary>
/// <remarks>
/// Every action acts for <see cref="ApiControllerBase.CurrentUserId"/>. A project the person is not a member of answers 404, as if it did not exist.
/// Changes never answer with a content: the caller has just sent it.
/// </remarks>
/// <param name="mediator">Sends the commands and queries.</param>
[Route("api/projects/{projectId:guid}/documents")]
[Tags("Project documents")]
public class ProjectDocumentsController(IMediator mediator) : ApiControllerBase
{
    /// <summary>
    /// Lists the documents of one of the signed-in person's projects, without their contents.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The documents in their order, with the list version; no items for a new project.</returns>
    [HttpGet]
    [EndpointName("GetProjectDocuments")]
    [EndpointSummary("The documents of a project")]
    [ProducesResponseType<ProjectDocumentsModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectDocumentsModel> GetListAsync(Guid projectId, CancellationToken cancellationToken)
        => mediator.SendQuery<GetProjectDocumentsQuery, ProjectDocumentsModel>(new GetProjectDocumentsQuery(projectId, CurrentUserId), cancellationToken);

    /// <summary>
    /// Reads one document with its content.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="documentId">The document id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The document.</returns>
    [HttpGet("{documentId:guid}")]
    [EndpointName("GetProjectDocument")]
    [EndpointSummary("One document of a project")]
    [ProducesResponseType<ProjectDocumentModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectDocumentModel> GetAsync(Guid projectId, Guid documentId, CancellationToken cancellationToken)
        => mediator.SendQuery<GetProjectDocumentQuery, ProjectDocumentModel>(new GetProjectDocumentQuery(projectId, documentId, CurrentUserId), cancellationToken);

    /// <summary>
    /// Puts all current documents of a project into one text for an AI assistant.
    /// </summary>
    /// <remarks>
    /// Without a current document it answers 400 with <see cref="ProjectDocumentErrorCodes.ContextEmpty"/>.
    /// </remarks>
    /// <param name="projectId">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The text, with the numbers of included and left out documents.</returns>
    [HttpGet("context")]
    [EndpointName("GetProjectContext")]
    [EndpointSummary("The documents of a project as one text for AI")]
    [ProducesResponseType<ProjectContextModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectContextModel> GetContextAsync(Guid projectId, CancellationToken cancellationToken)
        => mediator.SendQuery<GetProjectContextQuery, ProjectContextModel>(new GetProjectContextQuery(projectId, CurrentUserId), cancellationToken);

    /// <summary>
    /// Adds a document after the last one.
    /// </summary>
    /// <remarks>
    /// Answers 200 rather than 201, as the other parts of a project do.
    /// </remarks>
    /// <param name="projectId">The project id.</param>
    /// <param name="request">The texts of the document.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The new document, without its content.</returns>
    [HttpPost]
    [RequiresIdempotencyKey]
    [EndpointName("AddProjectDocument")]
    [EndpointSummary("Add a document to a project")]
    [ProducesResponseType<ProjectDocumentListModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectDocumentListModel> AddAsync(Guid projectId, AddProjectDocumentRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<AddProjectDocumentCommand, ProjectDocumentListModel>(new AddProjectDocumentCommand(projectId, CurrentUserId, IdempotencyKeyHeader.Read(Request), request), cancellationToken);

    /// <summary>
    /// Saves the name, short description, origin and content of a document at once.
    /// </summary>
    /// <param name="projectId">The project id.</param>
    /// <param name="documentId">The document id.</param>
    /// <param name="request">The texts and the version they were edited from.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The document with its new version, without its content.</returns>
    [HttpPut("{documentId:guid}")]
    [EndpointName("UpdateProjectDocument")]
    [EndpointSummary("Save a document of a project")]
    [ProducesResponseType<ProjectDocumentListModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectDocumentListModel> UpdateAsync(Guid projectId, Guid documentId, UpdateProjectDocumentRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<UpdateProjectDocumentCommand, ProjectDocumentListModel>(new UpdateProjectDocumentCommand(projectId, documentId, CurrentUserId, request), cancellationToken);

    /// <summary>
    /// Marks a document as current or outdated.
    /// </summary>
    /// <remarks>
    /// The version of the texts stays, so unsaved edits of other members can still be saved.
    /// </remarks>
    /// <param name="projectId">The project id.</param>
    /// <param name="documentId">The document id.</param>
    /// <param name="request">The new state.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The document in its new state, without its content.</returns>
    [HttpPut("{documentId:guid}/state")]
    [EndpointName("MarkProjectDocument")]
    [EndpointSummary("Mark a document as current or outdated")]
    [ProducesResponseType<ProjectDocumentListModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectDocumentListModel> MarkAsync(Guid projectId, Guid documentId, MarkProjectDocumentRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<MarkProjectDocumentCommand, ProjectDocumentListModel>(new MarkProjectDocumentCommand(projectId, documentId, CurrentUserId, request), cancellationToken);

    /// <summary>
    /// Moves a document to another position; the documents in between shift by one.
    /// </summary>
    /// <remarks>
    /// Moving a document to the position it has changes nothing, so the list version stays the same.
    /// </remarks>
    /// <param name="projectId">The project id.</param>
    /// <param name="documentId">The document id.</param>
    /// <param name="request">The new position and the list version it was chosen in.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The documents in the new order, with the new list version.</returns>
    [HttpPut("{documentId:guid}/position")]
    [EndpointName("MoveProjectDocument")]
    [EndpointSummary("Move a document of a project")]
    [ProducesResponseType<ProjectDocumentsModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectDocumentsModel> MoveAsync(Guid projectId, Guid documentId, MoveProjectDocumentRequest request, CancellationToken cancellationToken)
        => mediator.SendCommand<MoveProjectDocumentCommand, ProjectDocumentsModel>(new MoveProjectDocumentCommand(projectId, documentId, CurrentUserId, request), cancellationToken);

    /// <summary>
    /// Deletes a document with its content; the later documents move up by one.
    /// </summary>
    /// <remarks>
    /// Answers 200 with the list rather than 204, so the caller gets the new list version.
    /// </remarks>
    /// <param name="projectId">The project id.</param>
    /// <param name="documentId">The document id.</param>
    /// <param name="version">The version of the texts the person saw; a missing one answers 400.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The remaining documents, with the new list version.</returns>
    [HttpDelete("{documentId:guid}")]
    [EndpointName("DeleteProjectDocument")]
    [EndpointSummary("Delete a document of a project")]
    [ProducesResponseType<ProjectDocumentsModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, MediaTypeNames.Application.ProblemJson)]
    public Task<ProjectDocumentsModel> DeleteAsync(Guid projectId, Guid documentId, [FromQuery] Guid version, CancellationToken cancellationToken)
        => mediator.SendCommand<DeleteProjectDocumentCommand, ProjectDocumentsModel>(new DeleteProjectDocumentCommand(projectId, documentId, CurrentUserId, version), cancellationToken);
}
