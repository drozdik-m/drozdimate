using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Boundaries;

/// <summary>
/// Chooses or removes the document a boundary comes from, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="BoundaryId">The boundary id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The boundary, with its new version.</returns>
public record SetProjectBoundarySourceCommand(Guid ProjectId, Guid BoundaryId, Guid UserId, Guid IdempotencyKey, SetProjectBoundarySourceRequest Data)
    : ICommand<ProjectBoundaryModel>, IValidatedMessage<SetProjectBoundarySourceCommand>, IIdRequest<Guid>, IDataRequest<SetProjectBoundarySourceRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, BoundaryId, Data };

    /// <inheritdoc />
    public AbstractValidator<SetProjectBoundarySourceCommand> Validator
        => new RequestIdDataValidator<SetProjectBoundarySourceCommand, Guid, SetProjectBoundarySourceRequest, SetProjectBoundarySourceRequestValidator>();
}

/// <summary>
/// Handles <see cref="SetProjectBoundarySourceCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class SetProjectBoundarySourceCommandHandler(AppDomainContext context) : ICommandHandler<SetProjectBoundarySourceCommand, ProjectBoundaryModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such boundary.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has no such document.</exception>
    /// <exception cref="BusinessConflictException">The boundary changed since that version.</exception>
    public async Task<ProjectBoundaryModel> HandleAsync(SetProjectBoundarySourceCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.BoundaryList)
            .Include(e => e.Documents)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectBoundaryMapping.ToModel(project.SetBoundarySource(command.BoundaryId, command.Data.SourceDocumentId, command.Data.Version));
    }
}
