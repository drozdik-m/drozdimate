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
/// Copies a boundary with its text, description and source, directly after it, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="BoundaryId">The boundary id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <returns>The copy.</returns>
public record DuplicateProjectBoundaryCommand(Guid ProjectId, Guid BoundaryId, Guid UserId, Guid IdempotencyKey)
    : ICommand<ProjectBoundaryModel>, IValidatedMessage<DuplicateProjectBoundaryCommand>, IIdRequest<Guid>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, BoundaryId };

    /// <inheritdoc />
    public AbstractValidator<DuplicateProjectBoundaryCommand> Validator
        => new RequestIdValidator<DuplicateProjectBoundaryCommand, Guid>();
}

/// <summary>
/// Handles <see cref="DuplicateProjectBoundaryCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class DuplicateProjectBoundaryCommandHandler(AppDomainContext context) : ICommandHandler<DuplicateProjectBoundaryCommand, ProjectBoundaryModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such boundary.</exception>
    /// <exception cref="BusinessRuleValidationException">The project would have too many boundaries.</exception>
    public async Task<ProjectBoundaryModel> HandleAsync(DuplicateProjectBoundaryCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.BoundaryList)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectBoundaryMapping.ToModel(project.DuplicateBoundary(command.BoundaryId));
    }
}
