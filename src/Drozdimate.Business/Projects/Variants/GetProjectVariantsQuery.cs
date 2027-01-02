using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Variants;

/// <summary>
/// Reads the variants of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <returns>All variants, ordered by position.</returns>
public record GetProjectVariantsQuery(Guid ProjectId) : IQuery<ProjectVariantsModel>;

/// <summary>
/// Handles <see cref="GetProjectVariantsQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class GetProjectVariantsQueryHandler(AppDomainContext context) : IQueryHandler<GetProjectVariantsQuery, ProjectVariantsModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member: the same answer, so ids reveal nothing.</exception>
    public async Task<ProjectVariantsModel> HandleAsync(GetProjectVariantsQuery query, CancellationToken cancellationToken)
    {
        // The modules give the order of those of each variant. Each list loads in its own query, so no columns are repeated on every row
        var project = await context.Projects
            .AsNoTracking()
            .AsSplitQuery()
            .IgnoreAutoIncludes()
            .Include(e => e.VariantPlan!.Modules)
            .Include(e => e.VariantPlan!.Variants)
            .ThenInclude(e => e.Modules)
            .Where(e => e.Id == query.ProjectId)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

        return ProjectVariantMapping.ToVariantsModel(ProjectVariantMapping.PlanOf(project));
    }
}
