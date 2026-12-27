using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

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
    : ICommand<ProjectBoundaryModel>, IValidatedMessage<DescribeProjectBoundaryCommand>, IIdRequest<Guid>, IDataRequest<DescribeProjectBoundaryRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<DescribeProjectBoundaryCommand> Validator
        => new RequestIdDataValidator<DescribeProjectBoundaryCommand, Guid, DescribeProjectBoundaryRequest, DescribeProjectBoundaryRequestValidator>();
}

/// <summary>
/// Handles <see cref="DescribeProjectBoundaryCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="keys">The stored answers of earlier changes.</param>
public class DescribeProjectBoundaryCommandHandler(AppDomainContext context, IdempotencyKeys keys) : ICommandHandler<DescribeProjectBoundaryCommand, ProjectBoundaryModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such boundary.</exception>
    /// <exception cref="BusinessRuleValidationException">The description is too long.</exception>
    /// <exception cref="BusinessConflictException">The boundary changed since that version, or others kept changing the boundaries at the same moment.</exception>
    public Task<ProjectBoundaryModel> HandleAsync(DescribeProjectBoundaryCommand command, CancellationToken cancellationToken)
    {
        var call = new IdempotentCall(command.UserId, command.IdempotencyKey, nameof(DescribeProjectBoundaryCommand), new { command.ProjectId, command.BoundaryId, command.Data });
        return ProjectLoading.ChangeBoundariesAsync(
            context,
            keys,
            command.ProjectId,
            call,
            project => ProjectBoundaryMapping.ToModel(project.DescribeBoundary(command.BoundaryId, BoundaryDescription.CreateOrThrow(command.Data.Description), command.Data.Version)),
            cancellationToken);
    }
}
