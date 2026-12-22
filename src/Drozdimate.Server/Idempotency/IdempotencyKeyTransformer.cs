using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace Drozdimate.Server.Idempotency;

/// <summary>
/// Adds the required <see cref="IdempotencyKeyHeader"/> to the operations marked with <see cref="RequiresIdempotencyKeyAttribute"/>.
/// </summary>
/// <remarks>
/// The generated client types then refuse a call without the header.
/// </remarks>
public sealed class IdempotencyKeyTransformer : IOpenApiOperationTransformer
{
    /// <inheritdoc />
    public Task TransformAsync(OpenApiOperation operation, OpenApiOperationTransformerContext context, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(operation);
        ArgumentNullException.ThrowIfNull(context);

        if (context.Description.ActionDescriptor.EndpointMetadata.OfType<RequiresIdempotencyKeyAttribute>().Any())
        {
            operation.Parameters ??= [];
            operation.Parameters.Add(new OpenApiParameter
            {
                Name = IdempotencyKeyHeader.Name,
                In = ParameterLocation.Header,
                Required = true,
                Description = "Created once per action. Repeating the request with the same key returns the first answer and changes nothing.",
                Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "uuid" },
            });
        }

        return Task.CompletedTask;
    }
}
