using Drozdimate.Business.Api.Projects.Areas;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Areas;

/// <summary>
/// Moves one area of a project the person is a member of to another position.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="AreaId">The area id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="Data">The new position and the list version it was chosen in.</param>
/// <returns>The project's areas in the new order, with the new list version.</returns>
public record MoveProjectAreaCommand(Guid ProjectId, Guid AreaId, Guid UserId, MoveProjectAreaRequest Data)
    : ICommand<ProjectAreasModel>, IValidatedMessage<MoveProjectAreaCommand>, IIdRequest<Guid>, IDataRequest<MoveProjectAreaRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<MoveProjectAreaCommand> Validator
        => new RequestIdDataValidator<MoveProjectAreaCommand, Guid, MoveProjectAreaRequest, MoveProjectAreaRequestValidator>();
}

/// <summary>
/// Handles <see cref="MoveProjectAreaCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class MoveProjectAreaCommandHandler(AppDomainContext context) : ICommandHandler<MoveProjectAreaCommand, ProjectAreasModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such area.</exception>
    /// <exception cref="BusinessRuleValidationException">The position is outside the list.</exception>
    /// <exception cref="BusinessConflictException">The list changed since that version, or another area change was saved at the same moment.</exception>
    public async Task<ProjectAreasModel> HandleAsync(MoveProjectAreaCommand command, CancellationToken cancellationToken)
    {
        var project = await ProjectLoading.LoadForMemberAsync(context, command.ProjectId, command.UserId, cancellationToken);

        project.MoveArea(command.AreaId, command.Data.Position, command.Data.Version);
        await ProjectLoading.SaveAreasAsync(context, cancellationToken);

        return ProjectAreaMapping.ToModel(project);
    }
}
