using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Variants;

/// <summary>
/// Replaces the description of a module, in a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="ModuleId">The module id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="IdempotencyKey">The key of the action; a repeat with the same key returns the first answer.</param>
/// <param name="Data">The content of the request.</param>
/// <returns>The module, with its new version.</returns>
public record DescribeProjectModuleCommand(Guid ProjectId, Guid ModuleId, Guid UserId, Guid IdempotencyKey, DescribeProjectModuleRequest Data)
    : ICommand<ProjectModuleModel>, IValidatedMessage<DescribeProjectModuleCommand>, IIdRequest<Guid>, IDataRequest<DescribeProjectModuleRequest>, IIdempotentProjectCommand
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    object IIdempotentCommand.Content => new { ProjectId, ModuleId, Data };

    /// <inheritdoc />
    public AbstractValidator<DescribeProjectModuleCommand> Validator
        => new RequestIdDataValidator<DescribeProjectModuleCommand, Guid, DescribeProjectModuleRequest, DescribeProjectModuleRequestValidator>();
}

/// <summary>
/// Handles <see cref="DescribeProjectModuleCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class DescribeProjectModuleCommandHandler(AppDomainContext context) : ICommandHandler<DescribeProjectModuleCommand, ProjectModuleModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such module.</exception>
    /// <exception cref="BusinessRuleValidationException">The description is too long.</exception>
    /// <exception cref="BusinessConflictException">The module changed since that version.</exception>
    public async Task<ProjectModuleModel> HandleAsync(DescribeProjectModuleCommand command, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .Include(e => e.VariantPlan)
            .GetProjectAsync(command.ProjectId, cancellationToken);

        return ProjectVariantMapping.ToModel(project.DescribeModule(command.ModuleId, ModuleDescription.CreateOrThrow(command.Data.Description), command.Data.Version));
    }
}
