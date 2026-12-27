using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Boundaries;

/// <summary>
/// Reads the boundaries of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <returns>All boundaries, ordered by type and position.</returns>
public record GetProjectBoundariesQuery(Guid ProjectId) : IQuery<ProjectBoundariesModel>;

/// <summary>
/// Handles <see cref="GetProjectBoundariesQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class GetProjectBoundariesQueryHandler(AppDomainContext context) : IQueryHandler<GetProjectBoundariesQuery, ProjectBoundariesModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member: the same answer, so ids reveal nothing.</exception>
    public async Task<ProjectBoundariesModel> HandleAsync(GetProjectBoundariesQuery query, CancellationToken cancellationToken)
    {
        // Only the boundaries are needed. They load in their own query, so the project's columns are not repeated on every row
        var project = await context.Projects
            .AsNoTracking()
            .AsSplitQuery()
            .IgnoreAutoIncludes()
            .Include(e => e.BoundaryList!.Boundaries)
            .Where(e => e.Id == query.ProjectId)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

        var boundaryList = project.BoundaryList ?? throw new InvalidOperationException("The project was loaded without its boundaries.");
        return ProjectBoundaryMapping.ToModel(boundaryList.Boundaries);
    }
}
