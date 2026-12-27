using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Documents;

/// <summary>
/// Moves one document of a project the person is a member of to another position.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="DocumentId">The document id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="Data">The new position and the list version it was chosen in.</param>
/// <returns>The project's documents in the new order, with the new list version.</returns>
public record MoveProjectDocumentCommand(Guid ProjectId, Guid DocumentId, Guid UserId, MoveProjectDocumentRequest Data)
    : ICommand<ProjectDocumentsModel>, IValidatedMessage<MoveProjectDocumentCommand>, IIdRequest<Guid>, IDataRequest<MoveProjectDocumentRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<MoveProjectDocumentCommand> Validator
        => new RequestIdDataValidator<MoveProjectDocumentCommand, Guid, MoveProjectDocumentRequest, MoveProjectDocumentRequestValidator>();
}

/// <summary>
/// Handles <see cref="MoveProjectDocumentCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class MoveProjectDocumentCommandHandler(AppDomainContext context) : ICommandHandler<MoveProjectDocumentCommand, ProjectDocumentsModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such document.</exception>
    /// <exception cref="BusinessRuleValidationException">The position is outside the list.</exception>
    /// <exception cref="BusinessConflictException">The list changed since that version, or others kept changing the documents at the same moment.</exception>
    public Task<ProjectDocumentsModel> HandleAsync(MoveProjectDocumentCommand command, CancellationToken cancellationToken)
        => ProjectLoading.ChangeDocumentsAsync(
            context,
            command.ProjectId,
            command.UserId,
            project =>
            {
                project.MoveDocument(command.DocumentId, command.Data.Position, command.Data.Version);
                return ProjectDocumentMapping.ToModelAsync(context, project, cancellationToken);
            },
            cancellationToken);
}
