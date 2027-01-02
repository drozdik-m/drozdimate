using Drozdimate.Business.Api.Projects.Export;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Export;

/// <summary>
/// Reads everything an export of a project the person is a member of can contain.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="WithDocuments">Whether the current documents come with their contents, which can be large.</param>
/// <param name="VariantId">The variant whose entries count, or <see langword="null"/> for all work.</param>
/// <returns>The stored content with the numbers of the summary.</returns>
public record GetProjectExportQuery(Guid ProjectId, bool WithDocuments, Guid? VariantId) : IQuery<ProjectExportModel>;

/// <summary>
/// Handles <see cref="GetProjectExportQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="timeProvider">The clock.</param>
public class GetProjectExportQueryHandler(AppDomainContext context, TimeProvider timeProvider) : IQueryHandler<GetProjectExportQuery, ProjectExportModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member: the same answer, so ids reveal nothing.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has no such variant: code <see cref="VariantPlan.ExportVariantNotFoundErrorCode"/>.</exception>
    public async Task<ProjectExportModel> HandleAsync(GetProjectExportQuery query, CancellationToken cancellationToken)
    {
        // The summary needs all lists. Outdated documents are read too, because a boundary can come from one
        var project = await context.Projects
            .AsNoTracking()
            .AsSplitQuery()
            .IgnoreAutoIncludes()
            .Include(e => e.Areas)
            .Include(e => e.WorkBreakdown!.Items)
            .Include(e => e.BoundaryList!.Boundaries)
            .Include(e => e.RiskList!.Risks)
            .Include(e => e.Documents)
            .Include(e => e.VariantPlan!.Modules)
            .Include(e => e.VariantPlan!.Variants)
            .ThenInclude(e => e.Modules)
            .Where(e => e.Id == query.ProjectId)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

        var contents = query.WithDocuments ? await ReadCurrentContentsAsync(query.ProjectId, cancellationToken) : [];
        return ProjectExportMapping.ToModel(project, project.CalculateSummary(query.VariantId), contents, timeProvider.GetUtcNow());
    }

    private Task<Dictionary<Guid, string>> ReadCurrentContentsAsync(Guid projectId, CancellationToken cancellationToken)
        => context.Projects
            .AsNoTracking()
            .Where(e => e.Id == projectId)
            .SelectMany(e => e.Documents!)
            .Where(e => e.State == ProjectDocumentState.Current)
            .Select(e => new { e.Id, e.Content!.Text })
            .ToDictionaryAsync(e => e.Id, e => e.Text.Value, cancellationToken);
}
