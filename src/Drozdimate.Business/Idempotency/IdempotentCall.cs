using System.Security.Cryptography;
using System.Text.Json;

namespace Drozdimate.Business.Idempotency;

/// <summary>
/// A request that must take effect once, however often it is sent.
/// </summary>
/// <param name="UserId">The record id of the person sending it. Keys of different people never meet.</param>
/// <param name="Key">The key the person's browser created for the action.</param>
/// <param name="Operation">The name of the operation, such as the command's.</param>
/// <param name="Content">Everything that decides what the request does: the ids from the address and the body.</param>
public sealed record IdempotentCall(Guid UserId, Guid Key, string Operation, object Content)
{
    /// <summary>
    /// Hashes the content, to tell a repeat from another request using the same key.
    /// </summary>
    /// <returns>The SHA-256 of the content's JSON.</returns>
    public byte[] HashContent() => SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(Content, Content.GetType()));
}
