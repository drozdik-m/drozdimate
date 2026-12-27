using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Documents;

/// <summary>
/// Reads the documents of a project the person is a member of, without their contents.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <returns>The documents in their order, with the list version.</returns>
public record GetProjectDocumentsQuery(Guid ProjectId, Guid UserId) : IQuery<ProjectDocumentsModel>;

/// <summary>
/// Handles <see cref="GetProjectDocumentsQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class GetProjectDocumentsQueryHandler(AppDomainContext context) : IQueryHandler<GetProjectDocumentsQuery, ProjectDocumentsModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member: the same answer, so ids reveal nothing.</exception>
    public async Task<ProjectDocumentsModel> HandleAsync(GetProjectDocumentsQuery query, CancellationToken cancellationToken)
    {
        var project = await context.Projects
            .AsNoTracking()
            .AsSplitQuery()
            .IgnoreAutoIncludes()
            .Include(e => e.Documents)
            .Where(e => e.Id == query.ProjectId && e.Members.Any(m => m.UserId == query.UserId))
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

        return await ProjectDocumentMapping.ToModelAsync(context, project, cancellationToken);
    }
}
