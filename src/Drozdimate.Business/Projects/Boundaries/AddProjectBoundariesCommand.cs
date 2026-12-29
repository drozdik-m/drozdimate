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
/// Adds boundaries of one type after its last one, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The new boundaries, in the order of the texts.</returns>
public record AddProjectBoundariesCommand(Guid ProjectId, Guid UserId, Guid IdempotencyKey, AddProjectBoundariesRequest Data)
    : ICommand<ProjectBoundariesModel>, IValidatedMessage<AddProjectBoundariesCommand>, IIdRequest<Guid>, IDataRequest<AddProjectBoundariesRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, Data };

    /// <inheritdoc />
    public AbstractValidator<AddProjectBoundariesCommand> Validator
        => new RequestIdDataValidator<AddProjectBoundariesCommand, Guid, AddProjectBoundariesRequest, AddProjectBoundariesRequestValidator>();
}

/// <summary>
/// Handles <see cref="AddProjectBoundariesCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class AddProjectBoundariesCommandHandler(AppDomainContext context) : ICommandHandler<AddProjectBoundariesCommand, ProjectBoundariesModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">A text breaks its rule, or the project would have too many boundaries.</exception>
    public async Task<ProjectBoundariesModel> HandleAsync(AddProjectBoundariesCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.BoundaryList)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        var texts = command.Data.Texts.Select(BoundaryText.CreateOrThrow).ToList();
        return ProjectBoundaryMapping.ToModel(project.AddBoundaries(BoundaryType.FromStructEnum(command.Data.Type), texts));
    }
}
