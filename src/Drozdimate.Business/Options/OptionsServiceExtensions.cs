using Drozdimate.Business.Idempotency;
using MartinDrozdik.DDD.Options;
using Microsoft.Extensions.DependencyInjection;

namespace Drozdimate.Business.Options;

/// <summary>
/// Registers the options of the business layer.
/// </summary>
public static class OptionsServiceExtensions
{
    /// <summary>
    /// Registers every option the business layer's handlers read.
    /// </summary>
    /// <remarks>
    /// Register each option with <c>services.AddValidatedAppOptions&lt;TOptions&gt;()</c>, so a missing or invalid section fails at startup rather than when a handler first reads it.
    /// </remarks>
    /// <param name="services">The service collection of the host.</param>
    /// <returns>The same service collection, for chaining.</returns>
    public static IServiceCollection AddBusinessOptions(this IServiceCollection services)
    {
        services.AddValidatedAppOptions<IdempotencyOptions>();

        return services;
    }
}
