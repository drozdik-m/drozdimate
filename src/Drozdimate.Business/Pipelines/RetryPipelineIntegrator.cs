using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Mediator.Pipelines;
using MartinDrozdik.DDD.Mediator.Pipelines.Integrators;
using Microsoft.Extensions.DependencyInjection;
using Polly;
using Polly.Retry;

namespace Drozdimate.Business.Pipelines;

/// <summary>
/// Adds <see cref="RetryPipeline{TCommand, TOutput}"/> to commands.
/// </summary>
/// <param name="isRetried">Recognises the exceptions after which the command may run again.</param>
public sealed class RetryPipelineIntegrator(Func<Exception, bool> isRetried) : CommandPipelineIntegrator
{
    /// <summary>
    /// How often a command runs again after its first attempt.
    /// </summary>
    public const int MaxRetries = 2;

    private readonly ResiliencePipeline _retries = new ResiliencePipelineBuilder()
        .AddRetry(new RetryStrategyOptions
        {
            ShouldHandle = new PredicateBuilder().Handle(isRetried),
            MaxRetryAttempts = MaxRetries,

            // Short and random, so two commands that collided do not meet again
            Delay = TimeSpan.FromMilliseconds(20),
            BackoffType = DelayBackoffType.Exponential,
            UseJitter = true,
        })
        .Build();

    /// <inheritdoc />
    public override ServicePipelineBuilder<TCommand, TOutput> BuildCommandPipeline<TCommand, TOutput>(ServicePipelineBuilder<TCommand, TOutput> builder)
        => builder.Add(services => new RetryPipeline<TCommand, TOutput>(services.GetRequiredService<AppDomainContext>(), _retries));

    /// <inheritdoc />
    public override ServicePipelineBuilder<TCommand> BuildUnitCommandPipeline<TCommand>(ServicePipelineBuilder<TCommand> builder)
        => builder.Add(services => new RetryPipeline<TCommand>(services.GetRequiredService<AppDomainContext>(), _retries));
}
