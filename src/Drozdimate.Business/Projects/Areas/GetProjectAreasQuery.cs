using Drozdimate.Business.Api.Projects.Areas;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Areas;

/// <summary>
/// Reads the areas of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <returns>The areas in their order, with the list version and the share total.</returns>
public record GetProjectAreasQuery(Guid ProjectId, Guid UserId) : IQuery<ProjectAreasModel>;

/// <summary>
/// Handles <see cref="GetProjectAreasQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class GetProjectAreasQueryHandler(AppDomainContext context) : IQueryHandler<GetProjectAreasQuery, ProjectAreasModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member: the same answer, so ids reveal nothing.</exception>
    public async Task<ProjectAreasModel> HandleAsync(GetProjectAreasQuery query, CancellationToken cancellationToken)
    {
        // Only the areas are needed, so the members are not loaded; the membership check is a filter
        var project = await context.Projects
            .AsNoTracking()
            .IgnoreAutoIncludes()
            .Include(e => e.Areas)
            .Where(e => e.Id == query.ProjectId && e.Members.Any(m => m.UserId == query.UserId))
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

        return ProjectAreaMapping.ToModel(project);
    }
}
