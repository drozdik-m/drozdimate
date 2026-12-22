using Drozdimate.Business.Api.Projects.Areas;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Areas;

/// <summary>
/// Adds one area at the end of the areas of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="Data">The new area's content.</param>
/// <returns>The project's areas, the new one last, with the new list version.</returns>
public record AddProjectAreaCommand(Guid ProjectId, Guid UserId, ProjectAreaContentRequest Data)
    : ICommand<ProjectAreasModel>, IValidatedMessage<AddProjectAreaCommand>, IIdRequest<Guid>, IDataRequest<ProjectAreaContentRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<AddProjectAreaCommand> Validator
        => new RequestIdDataValidator<AddProjectAreaCommand, Guid, ProjectAreaContentRequest, ProjectAreaContentRequestValidator>();
}

/// <summary>
/// Handles <see cref="AddProjectAreaCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class AddProjectAreaCommandHandler(AppDomainContext context) : ICommandHandler<AddProjectAreaCommand, ProjectAreasModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">A value breaks its rule, the name is taken, or the project has the most areas allowed.</exception>
    /// <exception cref="BusinessConflictException">Another area change was saved at the same moment.</exception>
    public async Task<ProjectAreasModel> HandleAsync(AddProjectAreaCommand command, CancellationToken cancellationToken)
    {
        var project = await ProjectLoading.LoadForMemberAsync(context, command.ProjectId, command.UserId, cancellationToken);

        project.AddArea(ProjectAreaMapping.ToDefinition(command.Data));
        await ProjectLoading.SaveAreasAsync(context, cancellationToken);

        return ProjectAreaMapping.ToModel(project);
    }
}
