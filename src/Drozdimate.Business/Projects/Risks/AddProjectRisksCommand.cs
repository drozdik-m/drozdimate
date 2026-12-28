using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Risks;

/// <summary>
/// Adds risks after the last one, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The new risks, in the order of the texts.</returns>
public record AddProjectRisksCommand(Guid ProjectId, Guid UserId, Guid IdempotencyKey, AddProjectRisksRequest Data)
    : ICommand<ProjectRisksModel>, IValidatedMessage<AddProjectRisksCommand>, IIdRequest<Guid>, IDataRequest<AddProjectRisksRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<AddProjectRisksCommand> Validator
        => new RequestIdDataValidator<AddProjectRisksCommand, Guid, AddProjectRisksRequest, AddProjectRisksRequestValidator>();
}

/// <summary>
/// Handles <see cref="AddProjectRisksCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class AddProjectRisksCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<AddProjectRisksCommand, ProjectRisksModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">A text breaks its rule, or the project would have too many risks.</exception>
    /// <exception cref="BusinessConflictException">Not stored, because others kept changing the risks at the same moment.</exception>
    public Task<ProjectRisksModel> HandleAsync(AddProjectRisksCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(AddProjectRisksCommand), new { command.ProjectId, command.Data });
        return ProjectLoading.ChangeRisksAsync(
            context,
            keys,
            command.ProjectId,
            ProjectLists.None,
            call,
            project => ProjectRiskMapping.ToModel(project.AddRisks([.. command.Data.Texts.Select(RiskText.CreateOrThrow)])),
            cancellationToken);
    }
}
