using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Boundaries;

/// <summary>
/// Moves a boundary within its type or into another one, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="BoundaryId">The boundary id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The moved boundary.</returns>
public record MoveProjectBoundaryCommand(Guid ProjectId, Guid BoundaryId, Guid UserId, Guid IdempotencyKey, MoveProjectBoundaryRequest Data)
    : ICommand<ProjectBoundaryModel>, IValidatedMessage<MoveProjectBoundaryCommand>, IIdRequest<Guid>, IDataRequest<MoveProjectBoundaryRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, BoundaryId, Data };

    /// <inheritdoc />
    public AbstractValidator<MoveProjectBoundaryCommand> Validator
        => new RequestIdDataValidator<MoveProjectBoundaryCommand, Guid, MoveProjectBoundaryRequest, MoveProjectBoundaryRequestValidator>();
}

/// <summary>
/// Handles <see cref="MoveProjectBoundaryCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class MoveProjectBoundaryCommandHandler(AppDomainContext context) : ICommandHandler<MoveProjectBoundaryCommand, ProjectBoundaryModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such boundary.</exception>
    /// <exception cref="BusinessConflictException">The neighbor is not in that type.</exception>
    public async Task<ProjectBoundaryModel> HandleAsync(MoveProjectBoundaryCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.BoundaryList)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectBoundaryMapping.ToModel(project.MoveBoundary(command.BoundaryId, BoundaryType.FromStructEnum(command.Data.Type), command.Data.AfterBoundaryId));
    }
}
