using Drozdimate.Domain.Projects;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects;

/// <summary>
/// Loading a project for a change, shared by the project commands.
/// </summary>
internal static class ProjectQueryExtensions
{
    /// <summary>
    /// Loads one project, tracked, with its members, its areas and what the query includes.
    /// </summary>
    /// <remarks>
    /// Include each list the change needs. The domain throws when one is missing.
    /// The lists load in separate queries, so the result is not a product of their rows.
    /// Whether the person is a member is not checked here: <see cref="AppDomainContext.MembershipFilterName"/> hides every other project.
    /// </remarks>
    /// <param name="projects">The projects, with the lists to include.</param>
    /// <param name="id">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    public static async Task<Project> GetProjectAsync(this IQueryable<Project> projects, Guid id, CancellationToken cancellationToken)
        => await projects
            .AsSplitQuery()
            .SingleOrDefaultAsync(e => e.Id == id, cancellationToken)
            ?? throw ProjectMapping.NotFound();
}
