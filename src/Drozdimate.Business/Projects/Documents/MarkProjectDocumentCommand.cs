using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Documents;

/// <summary>
/// Marks one document of a project the person is a member of as current or outdated.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="DocumentId">The document id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="Data">The new state.</param>
/// <returns>The document in its new state, without its content.</returns>
public record MarkProjectDocumentCommand(Guid ProjectId, Guid DocumentId, Guid UserId, MarkProjectDocumentRequest Data)
    : ICommand<ProjectDocumentListModel>, IValidatedMessage<MarkProjectDocumentCommand>, IIdRequest<Guid>, IDataRequest<MarkProjectDocumentRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<MarkProjectDocumentCommand> Validator
        => new RequestIdDataValidator<MarkProjectDocumentCommand, Guid, MarkProjectDocumentRequest, MarkProjectDocumentRequestValidator>();
}

/// <summary>
/// Handles <see cref="MarkProjectDocumentCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="timeProvider">The clock.</param>
public class MarkProjectDocumentCommandHandler(AppDomainContext context, TimeProvider timeProvider) : ICommandHandler<MarkProjectDocumentCommand, ProjectDocumentListModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such document.</exception>
    /// <exception cref="BusinessConflictException">Not stored, because others kept changing the documents at the same moment.</exception>
    public Task<ProjectDocumentListModel> HandleAsync(MarkProjectDocumentCommand command, CancellationToken cancellationToken)
        => ProjectLoading.ChangeDocumentsAsync(
            context,
            command.ProjectId,
            command.UserId,
            project =>
            {
                var state = ProjectDocumentState.FromStructEnum(command.Data.State);
                var document = project.MarkDocument(command.DocumentId, state, command.UserId, timeProvider.GetUtcNow());
                return ProjectDocumentMapping.ToListModelAsync(context, document, cancellationToken);
            },
            cancellationToken);
}
