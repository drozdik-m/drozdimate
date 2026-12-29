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
/// Replaces the description of a risk of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="RiskId">The risk id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The risk, with its new version.</returns>
public record DescribeProjectRiskCommand(Guid ProjectId, Guid RiskId, Guid UserId, Guid IdempotencyKey, DescribeProjectRiskRequest Data)
    : ICommand<ProjectRiskModel>, IValidatedMessage<DescribeProjectRiskCommand>, IIdRequest<Guid>, IDataRequest<DescribeProjectRiskRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, RiskId, Data };

    /// <inheritdoc />
    public AbstractValidator<DescribeProjectRiskCommand> Validator
        => new RequestIdDataValidator<DescribeProjectRiskCommand, Guid, DescribeProjectRiskRequest, DescribeProjectRiskRequestValidator>();
}

/// <summary>
/// Handles <see cref="DescribeProjectRiskCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class DescribeProjectRiskCommandHandler(AppDomainContext context) : ICommandHandler<DescribeProjectRiskCommand, ProjectRiskModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such risk.</exception>
    /// <exception cref="BusinessRuleValidationException">The description is too long.</exception>
    /// <exception cref="BusinessConflictException">The risk changed since that version.</exception>
    public async Task<ProjectRiskModel> HandleAsync(DescribeProjectRiskCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.RiskList)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectRiskMapping.ToModel(project.DescribeRisk(command.RiskId, RiskDescription.CreateOrThrow(command.Data.Description), command.Data.Version));
    }
}
