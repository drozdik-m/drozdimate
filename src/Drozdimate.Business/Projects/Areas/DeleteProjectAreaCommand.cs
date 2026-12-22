using Drozdimate.Business.Api.Projects.Areas;
using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Areas;

/// <summary>
/// Deletes one area of a project the person is a member of, with its work items; the later areas move up by one.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="AreaId">The area id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="Version">The area version the person saw when deciding to delete it.</param>
/// <param name="WorkItemCount">How many work items the person agreed to delete with the area.</param>
/// <returns>The project's remaining areas, with the new list version.</returns>
public record DeleteProjectAreaCommand(Guid ProjectId, Guid AreaId, Guid UserId, Guid Version, int WorkItemCount)
    : ICommand<ProjectAreasModel>, IValidatedMessage<DeleteProjectAreaCommand>, IIdRequest<Guid>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<DeleteProjectAreaCommand> Validator => new DeleteProjectAreaCommandValidator();
}

/// <summary>
/// Validates a <see cref="DeleteProjectAreaCommand"/>: the project id and the version must be set.
/// </summary>
/// <remarks>
/// A missing <c>version</c> in the address binds as <see cref="Guid.Empty"/>, which this validator refuses with the library's <c>InvalidObject</c> code.
/// </remarks>
public class DeleteProjectAreaCommandValidator : RequestIdValidator<DeleteProjectAreaCommand, Guid>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="DeleteProjectAreaCommandValidator"/> class.
    /// </summary>
    public DeleteProjectAreaCommandValidator()
    {
        RuleFor(e => e.Version)
            .NotEmpty();
    }
}

/// <summary>
/// Handles <see cref="DeleteProjectAreaCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class DeleteProjectAreaCommandHandler(AppDomainContext context) : ICommandHandler<DeleteProjectAreaCommand, ProjectAreasModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such area (perhaps deleted already).</exception>
    /// <exception cref="BusinessConflictException">The area changed since that version, it holds more work items than agreed, or another area change was saved at the same moment.</exception>
    public async Task<ProjectAreasModel> HandleAsync(DeleteProjectAreaCommand command, CancellationToken cancellationToken)
    {
        var project = await ProjectLoading.LoadWithWorkBreakdownAsync(context, command.ProjectId, command.UserId, cancellationToken);

        project.RemoveArea(command.AreaId, command.Version, command.WorkItemCount);
        await ProjectLoading.SaveAreasAsync(context, cancellationToken);

        return ProjectAreaMapping.ToModel(project);
    }
}
