using Drozdimate.Domain.Projects;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects;

/// <summary>
/// Loading and saving a project for a change, shared by the project commands.
/// </summary>
internal static class ProjectLoading
{
    /// <summary>
    /// Loads a project, tracked, when the person is one of its members.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <param name="id">The project id.</param>
    /// <param name="userId">The signed-in person's record id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    public static async Task<Project> LoadForMemberAsync(AppDomainContext context, Guid id, Guid userId, CancellationToken cancellationToken)
        => await context.Projects
            .Where(e => e.Id == id && e.Members.Any(m => m.UserId == userId))
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

    /// <summary>
    /// Saves the changes. When someone else saved the project in between, it throws the <c>ProjectChanged</c> error.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>A task that completes when the changes are saved.</returns>
    /// <exception cref="BusinessConflictException">Code <see cref="Project.ChangedErrorCode"/>: the version check passed, but another save won the race.</exception>
    public static async Task SaveAsync(AppDomainContext context, CancellationToken cancellationToken)
    {
        try
        {
            await context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException exception)
        {
            // The library answers this exception with 409 on its own, but under the generic Conflict code; clients match on ProjectChanged
            throw Project.ChangedException(exception);
        }
    }
}
