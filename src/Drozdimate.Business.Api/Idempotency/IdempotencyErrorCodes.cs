namespace Drozdimate.Business.Api.Idempotency;

/// <summary>
/// Stable error codes of requests that need an <c>Idempotency-Key</c> header, sent as the <c>code</c> of the problem details.
/// </summary>
public static class IdempotencyErrorCodes
{
    /// <summary>
    /// The header is missing or is not a UUID.
    /// </summary>
    public const string KeyRequired = "IdempotencyKeyRequired";

    /// <summary>
    /// The person already used the key for a different request.
    /// </summary>
    public const string KeyReused = "IdempotencyKeyReused";
}
