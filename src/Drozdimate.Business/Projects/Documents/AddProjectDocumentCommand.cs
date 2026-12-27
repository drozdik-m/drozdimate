using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Documents;

/// <summary>
/// Adds a document after the last one, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The texts of the document.</param>
/// <returns>The new document, without its content.</returns>
public record AddProjectDocumentCommand(Guid ProjectId, Guid UserId, Guid IdempotencyKey, AddProjectDocumentRequest Data)
    : ICommand<ProjectDocumentListModel>, IValidatedMessage<AddProjectDocumentCommand>, IIdRequest<Guid>, IDataRequest<AddProjectDocumentRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<AddProjectDocumentCommand> Validator
        => new RequestIdDataValidator<AddProjectDocumentCommand, Guid, AddProjectDocumentRequest, AddProjectDocumentRequestValidator>();
}

/// <summary>
/// Handles <see cref="AddProjectDocumentCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
/// <param name="timeProvider">The clock.</param>
public class AddProjectDocumentCommandHandler(AppDomainContext context, IdempotencyKeys keys, TimeProvider timeProvider) : ICommandHandler<AddProjectDocumentCommand, ProjectDocumentListModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">A text breaks its rule, another document has the name, or the project has no room for another one.</exception>
    /// <exception cref="BusinessConflictException">Not stored, because others kept changing the documents at the same moment.</exception>
    public Task<ProjectDocumentListModel> HandleAsync(AddProjectDocumentCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(AddProjectDocumentCommand), new { command.ProjectId, command.Data });
        return ProjectLoading.ChangeDocumentsAsync(
            context,
            command.ProjectId,
            command.UserId,
            async project =>
            {
                // Repeat of a stored request. Membership was checked before, so the answer never reaches someone who has left the project
                var earlierAnswer = await keys.FindAnswerAsync<ProjectDocumentListModel>(call, cancellationToken);
                if (earlierAnswer is not null)
                {
                    return earlierAnswer;
                }

                var definition = ProjectDocumentMapping.ToDefinition(command.Data.Name, command.Data.ShortDescription, command.Data.Origin, command.Data.Content);
                var document = project.AddDocument(definition, command.UserId, timeProvider.GetUtcNow());
                var answer = await ProjectDocumentMapping.ToListModelAsync(context, document, cancellationToken);
                keys.Remember(call, answer);
                return answer;
            },
            cancellationToken);
    }
}
