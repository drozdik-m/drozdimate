using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Variants;

/// <summary>
/// Reads the modules of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <returns>All modules, ordered by position.</returns>
public record GetProjectModulesQuery(Guid ProjectId) : IQuery<ProjectModulesModel>;

/// <summary>
/// Handles <see cref="GetProjectModulesQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class GetProjectModulesQueryHandler(AppDomainContext context) : IQueryHandler<GetProjectModulesQuery, ProjectModulesModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member: the same answer, so ids reveal nothing.</exception>
    public async Task<ProjectModulesModel> HandleAsync(GetProjectModulesQuery query, CancellationToken cancellationToken)
    {
        // Only the modules are needed. They load in their own query, so the project's columns are not repeated on every row
        var project = await context.Projects
            .AsNoTracking()
            .AsSplitQuery()
            .IgnoreAutoIncludes()
            .Include(e => e.VariantPlan!.Modules)
            .Where(e => e.Id == query.ProjectId)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

        return ProjectVariantMapping.ToModel(ProjectVariantMapping.PlanOf(project).Modules);
    }
}
