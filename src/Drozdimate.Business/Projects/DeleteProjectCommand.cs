using Drozdimate.Business.Requests;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects;

/// <summary>
/// Deletes a project the person is a member of, for every member.
/// </summary>
/// <param name="Id">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
public record DeleteProjectCommand(Guid Id, Guid UserId) : ICommand, IValidatedMessage<DeleteProjectCommand>, IIdRequest<Guid>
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
    public Task HandleAsync(DeleteProjectCommand command, CancellationToken cancellationToken)
        => ProjectLoading.RetryDeadlocksAsync(
            context,
            async () =>
            {
                var project = await ProjectLoading.LoadWithWorkBreakdownAsync(context, command.Id, command.UserId, cancellationToken);

                // Memberships, areas, work items and documents go with it. The items are loaded, because EF has to delete them before their areas
                context.Projects.Remove(project);
                await ProjectLoading.SaveAsync(context, cancellationToken);
            });
}
