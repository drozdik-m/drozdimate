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
/// Changes the warranty of a project the person is a member of.
/// </summary>
/// <param name="Id">The project id.</param>
/// <param name="Data">The warranty and the version it was edited from.</param>
/// <returns>The project with the new warranty and its new version.</returns>
public record UpdateProjectWarrantyCommand(Guid Id, UpdateProjectWarrantyRequest Data)
    : ICommand<ProjectModel>, IValidatedMessage<UpdateProjectWarrantyCommand>, IIdRequest<Guid>, IDataRequest<UpdateProjectWarrantyRequest>
{
    /// <inheritdoc />
    public AbstractValidator<UpdateProjectWarrantyCommand> Validator
        => new RequestIdDataValidator<UpdateProjectWarrantyCommand, Guid, UpdateProjectWarrantyRequest, UpdateProjectWarrantyRequestValidator>();
}

/// <summary>
/// Handles <see cref="UpdateProjectWarrantyCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class UpdateProjectWarrantyCommandHandler(AppDomainContext context) : ICommandHandler<UpdateProjectWarrantyCommand, ProjectModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">The warranty is outside its limits.</exception>
    /// <exception cref="BusinessConflictException">The warranty changed since that version.</exception>
    public async Task<ProjectModel> HandleAsync(UpdateProjectWarrantyCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects.GetProjectAsync(command.Id, cancellationToken);

        project.ChangeWarranty(Warranty.CreateOrThrow(command.Data.Warranty), command.Data.Version);

        return ProjectMapping.ToModel(project);
    }
}
