using System.Security.Cryptography;
using System.Text.Json;
using Drozdimate.Business.Api.Idempotency;
using Drozdimate.Business.Projects;
using Drozdimate.Infrastructure;
using Drozdimate.Infrastructure.Idempotency;
using MartinDrozdik.DDD.Errors;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Extensions;
using MartinDrozdik.DDD.Mediator.Pipelines;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Idempotency;

/// <summary>
/// Remembers the answer of an <see cref="IIdempotentCommand"/> by its key, so a repeated request returns the first answer and changes nothing.
/// Other commands pass through.
/// </summary>
/// <remarks>
/// The answer is only added to the context. The save must be an outer step, which stores the change and its answer together.
/// Of two equal requests at the same moment, one save breaks the unique key; see <see cref="ProjectRaces.IsLost"/>. The retry of that one finds the answer here.
/// Only successes are remembered: a refused request changed nothing, so repeating it does no harm.
/// </remarks>
/// <typeparam name="TCommand">The type of the command.</typeparam>
/// <typeparam name="TOutput">The type of its answer.</typeparam>
/// <param name="context">The context the change is saved through.</param>
/// <param name="timeProvider">The clock.</param>
public sealed class IdempotencyPipeline<TCommand, TOutput>(AppDomainContext context, TimeProvider timeProvider) : IPipelineBehavior<TCommand, TOutput>
{
    private static readonly string Operation = typeof(TCommand).Name;

    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">The request is a repeat of an <see cref="IIdempotentProjectCommand"/>, but its project is gone or the person is no longer a member.</exception>
    /// <exception cref="BusinessRuleValidationException">The key belongs to a different request: code <see cref="IdempotencyErrorCodes.KeyReused"/>.</exception>
    public async Task<TOutput> HandleAsync(TCommand input, PipelineNextDelegate<TOutput> next, CancellationToken cancellationToken)
    {
        if (input is not IIdempotentCommand command)
        {
            return await next(cancellationToken);
        }

        // Repeat of a stored request
        var hash = SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(command.Content, command.Content.GetType()));
        var earlier = await FindEarlierAsync(command, hash, cancellationToken);
        if (earlier is not null)
        {
            return ReadAnswer(earlier);
        }

        TOutput answer;
        try
        {
            answer = await next(cancellationToken);
        }
        catch (BusinessRuleException)
        {
            // An equal request may have been stored after the look-up above. The handler then loaded its result, and refused to change it a second time.
            // Forget what the handler did, so the outer save stores nothing of it
            context.ChangeTracker.Clear();
            earlier = await FindEarlierAsync(command, hash, cancellationToken);
            if (earlier is null)
            {
                throw;
            }

            return ReadAnswer(earlier);
        }

        context.Add(new IdempotentRequest
        {
            UserId = command.UserId,
            Key = command.IdempotencyKey,
            Operation = Operation,
            RequestHash = hash,
            Answer = JsonSerializer.Serialize(answer),
            CreatedAt = timeProvider.GetUtcNow(),
        });
        return answer;
    }

    private static TOutput ReadAnswer(IdempotentRequest earlier)
        => JsonSerializer.Deserialize<TOutput>(earlier.Answer)
            ?? throw new InvalidOperationException("The stored answer of an idempotent request is empty.");

    private async Task<IdempotentRequest?> FindEarlierAsync(IIdempotentCommand command, byte[] hash, CancellationToken cancellationToken)
    {
        var earlier = await context.IdempotentRequests
            .AsNoTracking()
            .SingleOrDefaultAsync(e => e.UserId == command.UserId && e.Key == command.IdempotencyKey, cancellationToken);
        if (earlier is null)
        {
            return null;
        }

        // The handler, whose query is filtered by membership, does not run for a repeat. Without this check, someone who has left the project would still get the answer
        if (command is IIdempotentProjectCommand { ProjectId: var projectId }
            && !await context.Projects.AnyAsync(e => e.Id == projectId, cancellationToken))
        {
            throw ProjectMapping.NotFound();
        }

        if (earlier.Operation != Operation || !earlier.RequestHash.AsSpan().SequenceEqual(hash))
        {
            throw new ErrorBuilder()
                .WithCode(IdempotencyErrorCodes.KeyReused)
                .WithMessage("The idempotency key was already used for a different request.")
                .BuildValidationException();
        }

        return earlier;
    }
}
