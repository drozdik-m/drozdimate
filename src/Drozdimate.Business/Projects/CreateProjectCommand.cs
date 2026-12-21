using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects;

/// <summary>
/// Creates a project with the person as its only member.
/// </summary>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="Data">The name.</param>
/// <returns>The new project.</returns>
public record CreateProjectCommand(Guid UserId, CreateProjectRequest Data)
    : ICommand<ProjectModel>, IValidatedMessage<CreateProjectCommand>, IDataRequest<CreateProjectRequest>
{
    /// <inheritdoc />
    public AbstractValidator<CreateProjectCommand> Validator
        => new RequestDataValidator<CreateProjectCommand, CreateProjectRequest, CreateProjectRequestValidator>();
}

/// <summary>
/// Handles <see cref="CreateProjectCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class CreateProjectCommandHandler(AppDomainContext context) : ICommandHandler<CreateProjectCommand, ProjectModel>
{
    /// <inheritdoc />
    public async Task<ProjectModel> HandleAsync(CreateProjectCommand command, CancellationToken cancellationToken)
    {
        var project = Project.Create(ProjectName.CreateOrThrow(command.Data.Name), command.UserId);

        context.Projects.Add(project);
        await context.SaveChangesAsync(cancellationToken);

        return ProjectMapping.ToModel(project);
    }
}
