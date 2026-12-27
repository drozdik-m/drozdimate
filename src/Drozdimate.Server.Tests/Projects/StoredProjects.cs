using Drozdimate.Domain.Projects;
using Drozdimate.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// Reads projects as they are in the database, whoever their members are.
/// </summary>
internal static class StoredProjects
{
    /// <summary>
    /// Gets the projects of all people. A test reads outside of a request, where nobody is signed in and <see cref="AppDomainContext.Projects"/> is empty.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <returns>The query without the membership filter.</returns>
    public static IQueryable<Project> AllProjects(this AppDomainContext context)
        => context.Projects.IgnoreQueryFilters([AppDomainContext.MembershipFilterName]);
}
