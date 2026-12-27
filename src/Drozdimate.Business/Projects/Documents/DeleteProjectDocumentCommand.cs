using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Documents;

/// <summary>
/// Deletes one document of a project the person is a member of, with its content; the later documents move up by one.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="DocumentId">The document id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="Version">The version of the texts the person saw when deciding to delete the document.</param>
/// <returns>The project's remaining documents, with the new list version.</returns>
public record DeleteProjectDocumentCommand(Guid ProjectId, Guid DocumentId, Guid UserId, Guid Version)
    : ICommand<ProjectDocumentsModel>, IValidatedMessage<DeleteProjectDocumentCommand>, IIdRequest<Guid>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<DeleteProjectDocumentCommand> Validator => new DeleteProjectDocumentCommandValidator();
}

/// <summary>
/// Validates a <see cref="DeleteProjectDocumentCommand"/>: the project id and the version must be set.
/// </summary>
/// <remarks>
/// A missing <c>version</c> in the address binds as <see cref="Guid.Empty"/>, which this validator refuses with the library's <c>InvalidObject</c> code.
/// </remarks>
public class DeleteProjectDocumentCommandValidator : RequestIdValidator<DeleteProjectDocumentCommand, Guid>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="DeleteProjectDocumentCommandValidator"/> class.
    /// </summary>
    public DeleteProjectDocumentCommandValidator()
    {
        RuleFor(e => e.Version)
            .NotEmpty();
    }
}

/// <summary>
/// Handles <see cref="DeleteProjectDocumentCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class DeleteProjectDocumentCommandHandler(AppDomainContext context) : ICommandHandler<DeleteProjectDocumentCommand, ProjectDocumentsModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such document (perhaps deleted already).</exception>
    /// <exception cref="BusinessConflictException">Someone saved the texts since that version, or others kept changing the documents at the same moment.</exception>
    public Task<ProjectDocumentsModel> HandleAsync(DeleteProjectDocumentCommand command, CancellationToken cancellationToken)
        => ProjectLoading.ChangeDocumentsAsync(
            context,
            command.ProjectId,
            command.UserId,
            project =>
            {
                // The content is not loaded; the database deletes it with the document
                project.RemoveDocument(command.DocumentId, command.Version);
                return ProjectDocumentMapping.ToModelAsync(context, project, cancellationToken);
            },
            cancellationToken);
}
