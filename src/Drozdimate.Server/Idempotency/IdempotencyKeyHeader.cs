using Drozdimate.Business.Api.Idempotency;
using MartinDrozdik.DDD.Errors;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Extensions;

namespace Drozdimate.Server.Idempotency;

/// <summary>
/// The <c>Idempotency-Key</c> header: a UUID the browser creates once per action and sends again when it repeats the request.
/// </summary>
public static class IdempotencyKeyHeader
{
    /// <summary>
    /// The name of the header.
    /// </summary>
    public const string Name = "Idempotency-Key";

    /// <summary>
    /// Reads the key of a request.
    /// </summary>
    /// <param name="request">The request.</param>
    /// <returns>The key.</returns>
    /// <exception cref="BusinessRuleValidationException">The header is missing or is not a UUID: code <see cref="IdempotencyErrorCodes.KeyRequired"/>.</exception>
    public static Guid Read(HttpRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (Guid.TryParse(request.Headers[Name], out var key) && key != Guid.Empty)
        {
            return key;
        }

        const string message = $"The request needs an {Name} header with a UUID.";
        throw new ErrorBuilder()
            .WithCode(IdempotencyErrorCodes.KeyRequired)
            .WithMessage(message)
            .WithDetail(Name, message)
            .BuildValidationException();
    }
}
