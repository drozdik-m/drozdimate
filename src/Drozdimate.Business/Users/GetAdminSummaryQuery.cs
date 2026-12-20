using Drozdimate.Business.Api.Users;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Users;

/// <summary>
/// Reads the figures for the administration page.
/// </summary>
/// <returns>How many people have a record.</returns>
public record GetAdminSummaryQuery : IQuery<AdminSummaryModel>;

/// <summary>
/// Handles <see cref="GetAdminSummaryQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class GetAdminSummaryQueryHandler(AppDomainContext context) : IQueryHandler<GetAdminSummaryQuery, AdminSummaryModel>
{
    /// <inheritdoc />
    public async Task<AdminSummaryModel> HandleAsync(GetAdminSummaryQuery query, CancellationToken cancellationToken)
        => new() { UserCount = await context.Users.AsNoTracking().CountAsync(cancellationToken) };
}
