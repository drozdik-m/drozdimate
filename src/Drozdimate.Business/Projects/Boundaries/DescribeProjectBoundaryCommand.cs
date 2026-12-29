using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Boundaries;

/// <summary>
/// Replaces the description of a boundary of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="BoundaryId">The boundary id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The boundary, with its new version.</returns>
public record DescribeProjectBoundaryCommand(Guid ProjectId, Guid BoundaryId, Guid UserId, Guid IdempotencyKey, DescribeProjectBoundaryRequest Data)
    : ICommand<ProjectBoundaryModel>, IValidatedMessage<DescribeProjectBoundaryCommand>, IIdRequest<Guid>, IDataRequest<DescribeProjectBoundaryRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, BoundaryId, Data };

    /// <inheritdoc />
    public AbstractValidator<DescribeProjectBoundaryCommand> Validator
        => new RequestIdDataValidator<DescribeProjectBoundaryCommand, Guid, DescribeProjectBoundaryRequest, DescribeProjectBoundaryRequestValidator>();
}

/// <summary>
/// Handles <see cref="DescribeProjectBoundaryCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class DescribeProjectBoundaryCommandHandler(AppDomainContext context) : ICommandHandler<DescribeProjectBoundaryCommand, ProjectBoundaryModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such boundary.</exception>
    /// <exception cref="BusinessRuleValidationException">The description is too long.</exception>
    /// <exception cref="BusinessConflictException">The boundary changed since that version.</exception>
    public async Task<ProjectBoundaryModel> HandleAsync(DescribeProjectBoundaryCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.BoundaryList)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectBoundaryMapping.ToModel(project.DescribeBoundary(command.BoundaryId, BoundaryDescription.CreateOrThrow(command.Data.Description), command.Data.Version));
    }
}
