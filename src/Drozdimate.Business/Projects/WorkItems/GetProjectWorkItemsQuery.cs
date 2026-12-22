using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.WorkItems;

/// <summary>
/// Reads the work items of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <returns>All items, ordered by area, parent and position.</returns>
public record GetProjectWorkItemsQuery(Guid ProjectId, Guid UserId) : IQuery<ProjectWorkItemsModel>;

/// <summary>
/// Handles <see cref="GetProjectWorkItemsQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class GetProjectWorkItemsQueryHandler(AppDomainContext context) : IQueryHandler<GetProjectWorkItemsQuery, ProjectWorkItemsModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member: the same answer, so ids reveal nothing.</exception>
    public async Task<ProjectWorkItemsModel> HandleAsync(GetProjectWorkItemsQuery query, CancellationToken cancellationToken)
    {
        // Only the items are needed. They load in their own query, so the project's description is not repeated on every row
        var project = await context.Projects
            .AsNoTracking()
            .AsSplitQuery()
            .IgnoreAutoIncludes()
            .Include(e => e.WorkBreakdown!.Items)
            .Where(e => e.Id == query.ProjectId && e.Members.Any(m => m.UserId == query.UserId))
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

        var items = ProjectWorkItemMapping.BreakdownOf(project).Items
            .OrderBy(e => e.AreaId)
            .ThenBy(e => e.ParentWorkItemId)
            .ThenBy(e => e.Position);
        return new ProjectWorkItemsModel { Items = ProjectWorkItemMapping.ToModels(project, items) };
    }
}
