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
/// Undoes a delete of a boundary, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The new boundary, and whether its source and its own module are gone.</returns>
public record RestoreProjectBoundaryCommand(Guid ProjectId, Guid UserId, Guid IdempotencyKey, RestoreProjectBoundaryRequest Data)
    : ICommand<RestoredProjectBoundaryModel>, IValidatedMessage<RestoreProjectBoundaryCommand>, IIdRequest<Guid>, IDataRequest<RestoreProjectBoundaryRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, Data };

    /// <inheritdoc />
    public AbstractValidator<RestoreProjectBoundaryCommand> Validator
        => new RequestIdDataValidator<RestoreProjectBoundaryCommand, Guid, RestoreProjectBoundaryRequest, RestoreProjectBoundaryRequestValidator>();
}

/// <summary>
/// Handles <see cref="RestoreProjectBoundaryCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class RestoreProjectBoundaryCommandHandler(AppDomainContext context) : ICommandHandler<RestoreProjectBoundaryCommand, RestoredProjectBoundaryModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">The copy is not valid, or the project would have too many boundaries.</exception>
    public async Task<RestoredProjectBoundaryModel> HandleAsync(RestoreProjectBoundaryCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.BoundaryList)
            .Include(e => e.RiskList)
            .Include(e => e.Documents)
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        var restored = project.RestoreBoundary(ProjectBoundaryMapping.ToDeletedBoundary(command.Data));
        return new RestoredProjectBoundaryModel
        {
            Boundary = ProjectBoundaryMapping.ToModel(restored.Boundary),
            SourceRemoved = restored.SourceRemoved,
            ModuleRemoved = restored.ModuleRemoved,
        };
    }
}
