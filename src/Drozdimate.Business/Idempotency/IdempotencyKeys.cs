using System.Text.Json;
using Drozdimate.Business.Api.Idempotency;
using Drozdimate.Infrastructure;
using Drozdimate.Infrastructure.Databases;
using Drozdimate.Infrastructure.Idempotency;
using MartinDrozdik.DDD.Errors;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Extensions;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Idempotency;

/// <summary>
/// Remembers the answers of changes by their idempotency key, so a repeated request returns the first answer and changes nothing.
/// </summary>
/// <remarks>
/// A handler checks access, calls <see cref="FindAnswerAsync"/>, and without an answer makes the change and calls <see cref="Remember"/> before its one save.
/// Of two equal requests at the same moment, one save breaks the unique key; see <see cref="IsLostRace"/>. That handler starts over and finds the answer.
/// Only successes are remembered: a refused request changed nothing, so repeating it does no harm.
/// </remarks>
/// <param name="context">The context the change is saved through.</param>
/// <param name="timeProvider">The clock.</param>
public class IdempotencyKeys(AppDomainContext context, TimeProvider timeProvider)
{
    /// <summary>
    /// Tells whether a save failed because an equal request was stored at the same moment.
    /// </summary>
    /// <param name="exception">The exception of the save.</param>
    /// <returns><see langword="true"/> when starting over will find the answer.</returns>
    public static bool IsLostRace(DbUpdateException exception)
        => SqlUniqueViolation.IsViolation(exception, IdempotentRequestConfiguration.UserKeyIndexName);

    /// <summary>
    /// Finds the answer of an earlier request with the same key.
    /// </summary>
    /// <typeparam name="TAnswer">The type of the answer.</typeparam>
    /// <param name="call">The request.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The first answer, or <see langword="null"/> when the key is new.</returns>
    /// <exception cref="BusinessRuleValidationException">The key belongs to a different request: code <see cref="IdempotencyErrorCodes.KeyReused"/>.</exception>
    public async Task<TAnswer?> FindAnswerAsync<TAnswer>(IdempotentCall call, CancellationToken cancellationToken)
        where TAnswer : class
    {
        ArgumentNullException.ThrowIfNull(call);

        var earlier = await context.Set<IdempotentRequest>()
            .AsNoTracking()
            .SingleOrDefaultAsync(e => e.UserId == call.UserId && e.Key == call.Key, cancellationToken);
        if (earlier is null)
        {
            return null;
        }

        if (earlier.Operation != call.Operation || !earlier.RequestHash.AsSpan().SequenceEqual(call.HashContent()))
        {
            throw new ErrorBuilder()
                .WithCode(IdempotencyErrorCodes.KeyReused)
                .WithMessage("The idempotency key was already used for a different request.")
                .BuildValidationException();
        }

        return JsonSerializer.Deserialize<TAnswer>(earlier.Answer)
            ?? throw new InvalidOperationException("The stored answer of an idempotent request is empty.");
    }

    /// <summary>
    /// Adds the answer to the context, so the next save stores it together with the change.
    /// </summary>
    /// <typeparam name="TAnswer">The type of the answer.</typeparam>
    /// <param name="call">The request.</param>
    /// <param name="answer">Its answer.</param>
    public void Remember<TAnswer>(IdempotentCall call, TAnswer answer)
        where TAnswer : class
    {
        ArgumentNullException.ThrowIfNull(call);

        context.Add(new IdempotentRequest
        {
            UserId = call.UserId,
            Key = call.Key,
            Operation = call.Operation,
            RequestHash = call.HashContent(),
            Answer = JsonSerializer.Serialize(answer),
            CreatedAt = timeProvider.GetUtcNow(),
        });
    }
}
