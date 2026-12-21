using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects;

/// <summary>
/// Renames a project the person is a member of.
/// </summary>
/// <param name="Id">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="Data">The name and the version it was edited from.</param>
/// <returns>The project with the new name and its new version.</returns>
public record RenameProjectCommand(Guid Id, Guid UserId, RenameProjectRequest Data)
    : ICommand<ProjectModel>, IValidatedMessage<RenameProjectCommand>, IIdRequest<Guid>, IDataRequest<RenameProjectRequest>
{
    /// <inheritdoc />
    public AbstractValidator<RenameProjectCommand> Validator
        => new RequestIdDataValidator<RenameProjectCommand, Guid, RenameProjectRequest, RenameProjectRequestValidator>();
}

/// <summary>
/// Handles <see cref="RenameProjectCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class RenameProjectCommandHandler(AppDomainContext context) : ICommandHandler<RenameProjectCommand, ProjectModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">The name is empty or too long.</exception>
    /// <exception cref="BusinessConflictException">The project changed since that version.</exception>
    public async Task<ProjectModel> HandleAsync(RenameProjectCommand command, CancellationToken cancellationToken)
    {
        var project = await ProjectLoading.LoadForMemberAsync(context, command.Id, command.UserId, cancellationToken);

        project.Rename(ProjectName.CreateOrThrow(command.Data.Name), command.Data.Version);
        await ProjectLoading.SaveAsync(context, cancellationToken);

        return ProjectMapping.ToModel(project);
    }
}
