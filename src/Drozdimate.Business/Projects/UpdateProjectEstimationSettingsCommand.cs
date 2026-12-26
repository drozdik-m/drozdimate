using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Api.Projects.Estimation;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects;

/// <summary>
/// Replaces the estimation settings of a project the person is a member of.
/// </summary>
/// <param name="Id">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="Data">The settings and the version they were edited from.</param>
/// <returns>The project with the new settings and their new version.</returns>
public record UpdateProjectEstimationSettingsCommand(Guid Id, Guid UserId, UpdateEstimationSettingsRequest Data)
    : ICommand<ProjectModel>, IValidatedMessage<UpdateProjectEstimationSettingsCommand>, IIdRequest<Guid>, IDataRequest<UpdateEstimationSettingsRequest>
{
    /// <inheritdoc />
    public AbstractValidator<UpdateProjectEstimationSettingsCommand> Validator
        => new RequestIdDataValidator<UpdateProjectEstimationSettingsCommand, Guid, UpdateEstimationSettingsRequest, UpdateEstimationSettingsRequestValidator>();
}

/// <summary>
/// Handles <see cref="UpdateProjectEstimationSettingsCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class UpdateProjectEstimationSettingsCommandHandler(AppDomainContext context) : ICommandHandler<UpdateProjectEstimationSettingsCommand, ProjectModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">A number is outside its limits, too precise or not offered.</exception>
    /// <exception cref="BusinessConflictException">The settings changed since that version.</exception>
    public async Task<ProjectModel> HandleAsync(UpdateProjectEstimationSettingsCommand command, CancellationToken cancellationToken)
    {
        var data = command.Data;
        var project = await ProjectLoading.ChangeEstimationSettingsAsync(
            context,
            command.Id,
            command.UserId,
            project => project.UpdateEstimationSettings(
                EstimationSettings.Create(
                    ItemCorrelation.CreateOrThrow(data.Correlation),
                    SpreadDivisor.CreateOrThrow(data.SpreadDivisor),
                    RangeConfidence.CreateOrThrow(data.RangeConfidence)),
                data.Version),
            cancellationToken);

        return ProjectMapping.ToModel(project);
    }
}
