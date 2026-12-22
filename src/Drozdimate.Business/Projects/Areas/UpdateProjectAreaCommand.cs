using Drozdimate.Business.Api.Projects.Areas;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Areas;

/// <summary>
/// Saves one area of a project the person is a member of: its name, description and share at once.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="AreaId">The area id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="Data">The area's content and the version it was edited from.</param>
/// <returns>The project's areas, with the area's new version and the new list version.</returns>
public record UpdateProjectAreaCommand(Guid ProjectId, Guid AreaId, Guid UserId, UpdateProjectAreaRequest Data)
    : ICommand<ProjectAreasModel>, IValidatedMessage<UpdateProjectAreaCommand>, IIdRequest<Guid>, IDataRequest<UpdateProjectAreaRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<UpdateProjectAreaCommand> Validator
        => new RequestIdDataValidator<UpdateProjectAreaCommand, Guid, UpdateProjectAreaRequest, UpdateProjectAreaRequestValidator>();
}

/// <summary>
/// Handles <see cref="UpdateProjectAreaCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class UpdateProjectAreaCommandHandler(AppDomainContext context) : ICommandHandler<UpdateProjectAreaCommand, ProjectAreasModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such area.</exception>
    /// <exception cref="BusinessRuleValidationException">A value breaks its rule, or another area has the name.</exception>
    /// <exception cref="BusinessConflictException">The area changed since that version, or another area change was saved at the same moment.</exception>
    public async Task<ProjectAreasModel> HandleAsync(UpdateProjectAreaCommand command, CancellationToken cancellationToken)
    {
        var project = await ProjectLoading.LoadForMemberAsync(context, command.ProjectId, command.UserId, cancellationToken);

        project.UpdateArea(command.AreaId, ProjectAreaMapping.ToDefinition(command.Data), command.Data.Version);
        await ProjectLoading.SaveAreasAsync(context, cancellationToken);

        return ProjectAreaMapping.ToModel(project);
    }
}
