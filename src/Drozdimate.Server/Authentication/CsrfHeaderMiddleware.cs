using MartinDrozdik.DDD.Errors;
using MartinDrozdik.DDD.Extensions;

namespace Drozdimate.Server.Authentication;

/// <summary>
/// Rejects a state-changing <c>/api</c> request that lacks the <c>X-CSRF: 1</c> header.
/// </summary>
/// <remarks>
/// A page on another site cannot add a custom header to a request without a CORS preflight, which the server never allows.
/// Together with the <c>SameSite=Lax</c> session cookie, this blocks cross-site request forgery.
/// The OIDC callbacks never reach this middleware: the authentication middleware before it answers them.
/// A rejection is a business validation error, which the library's exception handler answers with 400 problem details:
/// <see cref="ErrorCode"/> as <c>code</c> and the message under <see cref="HeaderName"/> in <c>errors</c>.
/// </remarks>
/// <param name="next">The rest of the pipeline.</param>
public class CsrfHeaderMiddleware(RequestDelegate next)
{
    /// <summary>
    /// The header the frontend's API client sends on every request.
    /// </summary>
    public const string HeaderName = "X-CSRF";

    /// <summary>
    /// The error code of a rejected request.
    /// </summary>
    public const string ErrorCode = "CsrfHeaderMissing";

    /// <summary>
    /// Checks the request and passes it on, or rejects it.
    /// </summary>
    /// <param name="context">The request.</param>
    /// <returns>A task that completes when the request is handled.</returns>
    public Task InvokeAsync(HttpContext context)
    {
        if (IsStateChanging(context.Request) && context.Request.Headers[HeaderName] != "1")
        {
            const string message = $"State-changing requests need the {HeaderName}: 1 header.";
            throw new ErrorBuilder()
                .WithCode(ErrorCode)
                .WithMessage(message)
                .WithDetail(HeaderName, message)
                .BuildValidationException();
        }

        return next(context);
    }

    private static bool IsStateChanging(HttpRequest request)
        => request.Path.StartsWithSegments("/api", StringComparison.OrdinalIgnoreCase)
           && (HttpMethods.IsPost(request.Method)
               || HttpMethods.IsPut(request.Method)
               || HttpMethods.IsPatch(request.Method)
               || HttpMethods.IsDelete(request.Method));
}
