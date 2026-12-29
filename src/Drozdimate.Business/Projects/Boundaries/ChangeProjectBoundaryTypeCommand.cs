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
/// Makes a boundary the last one of another type, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="BoundaryId">The boundary id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The moved boundary.</returns>
public record ChangeProjectBoundaryTypeCommand(Guid ProjectId, Guid BoundaryId, Guid UserId, Guid IdempotencyKey, ChangeProjectBoundaryTypeRequest Data)
    : ICommand<ProjectBoundaryModel>, IValidatedMessage<ChangeProjectBoundaryTypeCommand>, IIdRequest<Guid>, IDataRequest<ChangeProjectBoundaryTypeRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, BoundaryId, Data };

    /// <inheritdoc />
    public AbstractValidator<ChangeProjectBoundaryTypeCommand> Validator
        => new RequestIdDataValidator<ChangeProjectBoundaryTypeCommand, Guid, ChangeProjectBoundaryTypeRequest, ChangeProjectBoundaryTypeRequestValidator>();
}

/// <summary>
/// Handles <see cref="ChangeProjectBoundaryTypeCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class ChangeProjectBoundaryTypeCommandHandler(AppDomainContext context) : ICommandHandler<ChangeProjectBoundaryTypeCommand, ProjectBoundaryModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such boundary.</exception>
    public async Task<ProjectBoundaryModel> HandleAsync(ChangeProjectBoundaryTypeCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.BoundaryList)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectBoundaryMapping.ToModel(project.ChangeBoundaryType(command.BoundaryId, BoundaryType.FromStructEnum(command.Data.Type)));
    }
}
