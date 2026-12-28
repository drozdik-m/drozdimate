using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Risks;

/// <summary>
/// Reads the risks of a project the person is a member of.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <returns>All risks, ordered by position.</returns>
public record GetProjectRisksQuery(Guid ProjectId) : IQuery<ProjectRisksModel>;

/// <summary>
/// Handles <see cref="GetProjectRisksQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class GetProjectRisksQueryHandler(AppDomainContext context) : IQueryHandler<GetProjectRisksQuery, ProjectRisksModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member: the same answer, so ids reveal nothing.</exception>
    public async Task<ProjectRisksModel> HandleAsync(GetProjectRisksQuery query, CancellationToken cancellationToken)
    {
        // Only the risks are needed. They load in their own query, so the project's columns are not repeated on every row
        var project = await context.Projects
            .AsNoTracking()
            .AsSplitQuery()
            .IgnoreAutoIncludes()
            .Include(e => e.RiskList!.Risks)
            .Where(e => e.Id == query.ProjectId)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

        var riskList = project.RiskList ?? throw new InvalidOperationException("The project was loaded without its risks.");
        return ProjectRiskMapping.ToModel(riskList.Risks);
    }
}
