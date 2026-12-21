using Drozdimate.Business.Api.Projects;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects;

/// <summary>
/// Lists the projects the person is a member of.
/// </summary>
/// <param name="UserId">The signed-in person's record id.</param>
/// <returns>The projects by name (the database collation: case-insensitive, Czech rules), then by id.</returns>
public record GetProjectListQuery(Guid UserId) : IQuery<IReadOnlyList<ProjectListModel>>;

/// <summary>
/// Handles <see cref="GetProjectListQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class GetProjectListQueryHandler(AppDomainContext context)
    : IQueryHandler<GetProjectListQuery, IReadOnlyList<ProjectListModel>>
{
    /// <inheritdoc />
    public async Task<IReadOnlyList<ProjectListModel>> HandleAsync(GetProjectListQuery query, CancellationToken cancellationToken)
    {
        var projects = await context.Projects
            .AsNoTracking()
            .Where(e => e.Members.Any(m => m.UserId == query.UserId))
            .OrderBy(e => e.Name)
            .ThenBy(e => e.Id)
            .Select(e => new { e.Id, e.Name })
            .ToListAsync(cancellationToken);

        return projects
            .Select(e => new ProjectListModel { Id = e.Id, Name = e.Name.Value })
            .ToList();
    }
}
