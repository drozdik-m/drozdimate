using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Documents;

/// <summary>
/// Saves the texts of one document of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="DocumentId">The document id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="Data">The texts and the version they were edited from.</param>
/// <returns>The document with its new version, without its content.</returns>
public record UpdateProjectDocumentCommand(Guid ProjectId, Guid DocumentId, Guid UserId, UpdateProjectDocumentRequest Data)
    : ICommand<ProjectDocumentListModel>, IValidatedMessage<UpdateProjectDocumentCommand>, IIdRequest<Guid>, IDataRequest<UpdateProjectDocumentRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<UpdateProjectDocumentCommand> Validator
        => new RequestIdDataValidator<UpdateProjectDocumentCommand, Guid, UpdateProjectDocumentRequest, UpdateProjectDocumentRequestValidator>();
}

/// <summary>
/// Handles <see cref="UpdateProjectDocumentCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="timeProvider">The clock.</param>
public class UpdateProjectDocumentCommandHandler(AppDomainContext context, TimeProvider timeProvider) : ICommandHandler<UpdateProjectDocumentCommand, ProjectDocumentListModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such document.</exception>
    /// <exception cref="BusinessRuleValidationException">A text breaks its rule, or another document has the name.</exception>
    /// <exception cref="BusinessConflictException">Someone saved the texts since that version, or others kept changing the documents at the same moment.</exception>
    public Task<ProjectDocumentListModel> HandleAsync(UpdateProjectDocumentCommand command, CancellationToken cancellationToken)
    {
        var data = command.Data;
        var definition = ProjectDocumentMapping.ToDefinition(data.Name, data.ShortDescription, data.Origin, data.Content);
        return ProjectLoading.ChangeDocumentsAsync(
            context,
            command.ProjectId,
            command.UserId,
            async project =>
            {
                // Only this document's content is needed. The domain answers when there is no such document
                var stored = project.Documents?.SingleOrDefault(e => e.Id == command.DocumentId);
                if (stored is not null)
                {
                    await context.Entry(stored).Reference(e => e.Content).LoadAsync(cancellationToken);
                }

                var document = project.UpdateDocument(command.DocumentId, definition, data.Version, command.UserId, timeProvider.GetUtcNow());
                return await ProjectDocumentMapping.ToListModelAsync(context, document, cancellationToken);
            },
            cancellationToken);
    }
}
