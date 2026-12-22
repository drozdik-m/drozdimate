using Drozdimate.Business.Api.Projects;
using Drozdimate.Domain.Projects;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects;

/// <summary>
/// Reads one project the person is a member of.
/// </summary>
/// <param name="Id">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <returns>The project with its current version.</returns>
public record GetProjectQuery(Guid Id, Guid UserId) : IQuery<ProjectModel>;

/// <summary>
/// Handles <see cref="GetProjectQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class GetProjectQueryHandler(AppDomainContext context) : IQueryHandler<GetProjectQuery, ProjectModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member: the same answer, so ids reveal nothing.</exception>
    public async Task<ProjectModel> HandleAsync(GetProjectQuery query, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .AsNoTracking()
            .AsSplitQuery()
            .Where(e => e.Id == query.Id && e.Members.Any(m => m.UserId == query.UserId))
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

        return ProjectMapping.ToModel(project);
    }
}
