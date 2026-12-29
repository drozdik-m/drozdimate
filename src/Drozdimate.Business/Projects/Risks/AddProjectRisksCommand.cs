using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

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
    : ICommand<ProjectRisksModel>, IValidatedMessage<AddProjectRisksCommand>, IIdRequest<Guid>, IDataRequest<AddProjectRisksRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, Data };

    /// <inheritdoc />
    public AbstractValidator<AddProjectRisksCommand> Validator
        => new RequestIdDataValidator<AddProjectRisksCommand, Guid, AddProjectRisksRequest, AddProjectRisksRequestValidator>();
}

/// <summary>
/// Handles <see cref="AddProjectRisksCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class AddProjectRisksCommandHandler(AppDomainContext context) : ICommandHandler<AddProjectRisksCommand, ProjectRisksModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">A text breaks its rule, or the project would have too many risks.</exception>
    public async Task<ProjectRisksModel> HandleAsync(AddProjectRisksCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.RiskList)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectRiskMapping.ToModel(project.AddRisks([.. command.Data.Texts.Select(RiskText.CreateOrThrow)]));
    }
}
