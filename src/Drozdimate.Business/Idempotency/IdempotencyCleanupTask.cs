using Drozdimate.Infrastructure;
using Drozdimate.Infrastructure.Idempotency;
using MartinDrozdik.DDD.Web.RecurringTasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Drozdimate.Business.Idempotency;

/// <summary>
/// Deletes the answers of changes that are older than <see cref="IdempotencyOptions.Retention"/>.
/// </summary>
/// <param name="context">The context the answers are stored in.</param>
/// <param name="options">The retention.</param>
/// <param name="timeProvider">The clock.</param>
public class IdempotencyCleanupTask(AppDomainContext context, IOptions<IdempotencyOptions> options, TimeProvider timeProvider) : IRecurringTask
{
    /// <inheritdoc />
    public Task RunAsync(CancellationToken cancellationToken)
    {
        var oldest = timeProvider.GetUtcNow() - options.Value.Retention;
        return context.Set<IdempotentRequest>()
            .Where(e => e.CreatedAt < oldest)
            .ExecuteDeleteAsync(cancellationToken);
    }
}
