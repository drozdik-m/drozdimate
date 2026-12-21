using MartinDrozdik.DDD.Exceptions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Drozdimate.Server.Authentication;

/// <summary>
/// The base of every module's controller under <c>/api</c>: it requires <see cref="Policies.AppUser"/>.
/// </summary>
/// <remarks>
/// A module controller gets the <c>user</c> role check without remembering it, and adds its own policy on top.
/// <see cref="AuthController"/> does not derive from it, because people without the role must still see who they are and sign out.
/// </remarks>
[ApiController]
[Authorize(Policy = Policies.AppUser)]
public abstract class ApiControllerBase : ControllerBase
{
    /// <summary>
    /// Gets the id of the signed-in person's user record, from the session.
    /// </summary>
    /// <exception cref="BusinessNotFoundException">The session carries no record id, so nothing can belong to it.</exception>
    protected Guid CurrentUserId
        => SessionClaims.GetUserId(User) ?? throw new BusinessNotFoundException("The session has no record id.");
}
