namespace Drozdimate.Server.Idempotency;

/// <summary>
/// Marks an action that reads <see cref="IdempotencyKeyHeader"/>, so the OpenAPI document lists the header as required.
/// </summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class RequiresIdempotencyKeyAttribute : Attribute
{
}
