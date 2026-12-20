using Drozdimate.Business.Api.Users;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator.Queries;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Users;

/// <summary>
/// Reads the signed-in person's record.
/// </summary>
/// <param name="Id">The record id from the session.</param>
/// <param name="Roles">The roles from the session; the identity provider owns them, so they are not stored.</param>
/// <returns>The person, with e-mail and name from the record.</returns>
public record GetCurrentUserQuery(Guid Id, IReadOnlyList<string> Roles) : IQuery<CurrentUserModel>;

/// <summary>
/// Handles <see cref="GetCurrentUserQuery"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class GetCurrentUserQueryHandler(AppDomainContext context) : IQueryHandler<GetCurrentUserQuery, CurrentUserModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">The record was deleted while the session lived.</exception>
    public async Task<CurrentUserModel> HandleAsync(GetCurrentUserQuery query, CancellationToken cancellationToken)
    {
        var user = await context.Users
            .AsNoTracking()
            .Where(e => e.Id == query.Id)
            .Select(e => new { e.Id, e.Email, e.DisplayName })
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw new BusinessNotFoundException("The signed-in person has no record.");

        return new CurrentUserModel
        {
            Id = user.Id,
            Email = user.Email.Value,
            DisplayName = user.DisplayName?.Value,
            Roles = query.Roles,
        };
    }
}
