using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Documents;

/// <summary>
/// Puts the boundaries and the current documents of a project the person is a member of into one text for an AI assistant.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <returns>The text, with the numbers of boundaries and of included and left out documents.</returns>
public record GetProjectContextQuery(Guid ProjectId) : IQuery<ProjectContextModel>;

/// <summary>
/// Handles <see cref="GetProjectContextQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class GetProjectContextQueryHandler(AppDomainContext context) : IQueryHandler<GetProjectContextQuery, ProjectContextModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member: the same answer, so ids reveal nothing.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has neither a current document nor a boundary.</exception>
    public async Task<ProjectContextModel> HandleAsync(GetProjectContextQuery query, CancellationToken cancellationToken)
    {
        // Outdated documents are loaded too: the domain leaves them out and counts them
        var project = await context.Projects
            .AsNoTracking()
            .AsSplitQuery()
            .IgnoreAutoIncludes()
            .Include(e => e.Documents!)
            .ThenInclude(e => e.Content)
            .Include(e => e.BoundaryList!.Boundaries)
            .Where(e => e.Id == query.ProjectId)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

        var result = project.ComposeContext();
        return new ProjectContextModel
        {
            Text = result.Text,
            DocumentCount = result.DocumentCount,
            OutdatedCount = result.OutdatedCount,
            BoundaryCount = result.BoundaryCount,
        };
    }
}
