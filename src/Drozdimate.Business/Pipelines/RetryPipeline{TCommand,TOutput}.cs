using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Mediator.Pipelines;
using Polly;

namespace Drozdimate.Business.Pipelines;

/// <summary>
/// Does the same as <see cref="RetryPipeline{TCommand}"/> for a command with an answer.
/// </summary>
/// <typeparam name="TCommand">The type of the command.</typeparam>
/// <typeparam name="TOutput">The type of its answer.</typeparam>
/// <param name="context">The context the handler changes.</param>
/// <param name="retries">Decides after which exceptions, how often and when to try again.</param>
public sealed class RetryPipeline<TCommand, TOutput>(AppDomainContext context, ResiliencePipeline retries)
    : RetryPipeline<TCommand>(context, retries), IPipelineBehavior<TCommand, TOutput>
{
    /// <inheritdoc />
    public Task<TOutput> HandleAsync(TCommand input, PipelineNextDelegate<TOutput> next, CancellationToken cancellationToken)
        => RunWithRetriesAsync(token => next(token), cancellationToken);
}
