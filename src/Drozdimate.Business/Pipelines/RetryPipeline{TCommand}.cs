using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Mediator.Pipelines;
using Polly;

namespace Drozdimate.Business.Pipelines;

/// <summary>
/// Runs the inner steps and the handler again when they failed for a reason that may be gone the next time, such as a save that lost against another one.
/// </summary>
/// <remarks>
/// Each attempt starts with an empty context, so the handler loads current data and the domain checks its rules on it.
/// The save must be an inner step, or its conflicts are never seen here.
/// </remarks>
/// <typeparam name="TCommand">The type of the command.</typeparam>
/// <param name="context">The context the handler changes.</param>
/// <param name="retries">Decides after which exceptions, how often and when to try again.</param>
public class RetryPipeline<TCommand>(AppDomainContext context, ResiliencePipeline retries) : IPipelineBehavior<TCommand>
{
    /// <inheritdoc />
    public Task HandleAsync(TCommand input, PipelineNextDelegate next, CancellationToken cancellationToken)
        => RunWithRetriesAsync(
            async token =>
            {
                await next(token);
                return true; // The command has no answer
            },
            cancellationToken);

    /// <summary>
    /// Runs the inner steps and the handler until they succeed or the attempts run out.
    /// </summary>
    /// <typeparam name="TResult">The type of the result.</typeparam>
    /// <param name="run">Runs the inner steps and the handler once.</param>
    /// <param name="cancellationToken">Cancels the attempts.</param>
    /// <returns>The result of the successful attempt.</returns>
    protected async Task<TResult> RunWithRetriesAsync<TResult>(Func<CancellationToken, Task<TResult>> run, CancellationToken cancellationToken)
    {
        var isRepeated = false;
        return await retries.ExecuteAsync(
            async token =>
            {
                if (isRepeated)
                {
                    // Forget the refused state, so this attempt reads everything again
                    context.ChangeTracker.Clear();
                }

                isRepeated = true;
                return await run(token);
            },
            cancellationToken);
    }
}
