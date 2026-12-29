using MartinDrozdik.DDD.Extensions;
using MartinDrozdik.DDD.Mediator.Pipelines;
using MartinDrozdik.DDD.Mediator.Pipelines.Integrators;
using Microsoft.Extensions.DependencyInjection;

namespace Drozdimate.Business.Idempotency;

/// <summary>
/// Adds <see cref="IdempotencyPipeline{TCommand, TOutput}"/> to commands.
/// </summary>
public sealed class IdempotencyPipelineIntegrator : CommandPipelineIntegrator
{
    /// <inheritdoc />
    public override IServiceCollection RegisterCommandPipeline<TCommand, TOutput>(IServiceCollection services)
        => services.AddScoped<IdempotencyPipeline<TCommand, TOutput>>();

    /// <inheritdoc />
    public override ServicePipelineBuilder<TCommand, TOutput> BuildCommandPipeline<TCommand, TOutput>(ServicePipelineBuilder<TCommand, TOutput> builder)
        => builder.Add<IdempotencyPipeline<TCommand, TOutput>>();

    /// <inheritdoc />
    /// <exception cref="NotSupportedException">The command is an <see cref="IIdempotentCommand"/>, but has no answer to remember.</exception>
    public override ServicePipelineBuilder<TCommand> BuildUnitCommandPipeline<TCommand>(ServicePipelineBuilder<TCommand> builder)
        => typeof(TCommand).IsAssignableTo(typeof(IIdempotentCommand))
            ? throw new NotSupportedException($"{typeof(TCommand).GetReadableName()} has no answer, so its key cannot be remembered.")
            : builder;
}
