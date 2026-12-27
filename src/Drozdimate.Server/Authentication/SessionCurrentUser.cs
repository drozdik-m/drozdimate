using Drozdimate.Domain.Users;

namespace Drozdimate.Server.Authentication;

/// <summary>
/// The person whose session sent the current request.
/// </summary>
/// <remarks>
/// The session is read at every use, because authentication may run after this service was created.
/// </remarks>
/// <param name="accessor">Gives the current request, if there is one.</param>
public class SessionCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    /// <inheritdoc />
    public Guid? UserId => accessor.HttpContext is not null ? SessionClaims.GetUserId(accessor.HttpContext.User) : null;
}
