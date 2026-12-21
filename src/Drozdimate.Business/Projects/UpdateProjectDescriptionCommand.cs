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
/// Replaces the description of a project the person is a member of.
/// </summary>
/// <param name="Id">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="Data">The text and the version it was edited from.</param>
/// <returns>The project with the stored text and its new version.</returns>
public record UpdateProjectDescriptionCommand(Guid Id, Guid UserId, UpdateProjectDescriptionRequest Data)
    : ICommand<ProjectModel>, IValidatedMessage<UpdateProjectDescriptionCommand>, IIdRequest<Guid>, IDataRequest<UpdateProjectDescriptionRequest>
{
    /// <inheritdoc />
    public AbstractValidator<UpdateProjectDescriptionCommand> Validator
        => new RequestIdDataValidator<UpdateProjectDescriptionCommand, Guid, UpdateProjectDescriptionRequest, UpdateProjectDescriptionRequestValidator>();
}

/// <summary>
/// Handles <see cref="UpdateProjectDescriptionCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class UpdateProjectDescriptionCommandHandler(AppDomainContext context)
    : ICommandHandler<UpdateProjectDescriptionCommand, ProjectModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">The text is too long.</exception>
    /// <exception cref="BusinessConflictException">The project changed since that version.</exception>
    public async Task<ProjectModel> HandleAsync(UpdateProjectDescriptionCommand command, CancellationToken cancellationToken)
    {
        var project = await ProjectLoading.LoadForMemberAsync(context, command.Id, command.UserId, cancellationToken);

        project.UpdateDescription(ProjectDescription.CreateOrThrow(command.Data.Description), command.Data.Version);
        await ProjectLoading.SaveAsync(context, cancellationToken);

        return ProjectMapping.ToModel(project);
    }
}
