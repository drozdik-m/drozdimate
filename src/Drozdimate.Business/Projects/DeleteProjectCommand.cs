using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects;

/// <summary>
/// Deletes a project the person is a member of, for every member.
/// </summary>
/// <param name="Id">The project id.</param>
public record DeleteProjectCommand(Guid Id) : ICommand, IValidatedMessage<DeleteProjectCommand>, IIdRequest<Guid>
{
    /// <inheritdoc />
    public AbstractValidator<DeleteProjectCommand> Validator => new RequestIdValidator<DeleteProjectCommand, Guid>();
}

/// <summary>
/// Handles <see cref="DeleteProjectCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class DeleteProjectCommandHandler(AppDomainContext context) : ICommandHandler<DeleteProjectCommand>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project (perhaps deleted already), or the person is not a member.</exception>
    public async Task HandleAsync(DeleteProjectCommand command, CancellationToken cancellationToken)
    {
        // Memberships, areas, work items, documents, boundaries and risks go with it.
        // The items are loaded, because EF has to delete them before their areas, and the risks, because EF has to delete them before the items they link to
        var project = await context.Projects
            .Include(e => e.WorkBreakdown)
            .Include(e => e.RiskList)
            .GetProjectAsync(command.Id, cancellationToken);

        context.Projects.Remove(project);
    }
}
