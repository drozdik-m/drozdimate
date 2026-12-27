using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Documents;

/// <summary>
/// Reads one document of a project the person is a member of, with its content.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="DocumentId">The document id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <returns>The document.</returns>
public record GetProjectDocumentQuery(Guid ProjectId, Guid DocumentId, Guid UserId) : IQuery<ProjectDocumentModel>;

/// <summary>
/// Handles <see cref="GetProjectDocumentQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class GetProjectDocumentQueryHandler(AppDomainContext context) : IQueryHandler<GetProjectDocumentQuery, ProjectDocumentModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, the person is not a member, or the project has no such document.</exception>
    public async Task<ProjectDocumentModel> HandleAsync(GetProjectDocumentQuery query, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .AsNoTracking()
            .AsSplitQuery()
            .IgnoreAutoIncludes()
            .Include(e => e.Documents!.Where(d => d.Id == query.DocumentId))
            .ThenInclude(e => e.Content)
            .Where(e => e.Id == query.ProjectId && e.Members.Any(m => m.UserId == query.UserId))
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

        var document = project.Documents?.SingleOrDefault()
            ?? throw new BusinessNotFoundException("The document does not exist.");

        return await ProjectDocumentMapping.ToModelAsync(context, document, cancellationToken);
    }
}
