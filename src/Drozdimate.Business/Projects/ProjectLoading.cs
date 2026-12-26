using Drozdimate.Business.Idempotency;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Infrastructure;
using Drozdimate.Infrastructure.Databases;
using MartinDrozdik.DDD.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects;

/// <summary>
/// Loading and saving a project for a change, shared by the project commands.
/// </summary>
internal static class ProjectLoading
{
    /// <summary>
    /// How often a change is tried that lost against another one.
    /// </summary>
    private const int MaxChangeAttempts = 3;

    /// <summary>
    /// Loads a project, tracked, with its members and areas, when the person is one of its members.
    /// </summary>
    /// <remarks>
    /// Members and areas load in separate queries, so the result is not a members × areas product.
    /// </remarks>
    /// <param name="context">The domain context.</param>
    /// <param name="id">The project id.</param>
    /// <param name="userId">The signed-in person's record id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    public static async Task<Project> LoadForMemberAsync(AppDomainContext context, Guid id, Guid userId, CancellationToken cancellationToken)
        => await context.Projects
            .AsSplitQuery()
            .Where(e => e.Id == id && e.Members.Any(m => m.UserId == userId))
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

    /// <summary>
    /// Loads a project as <see cref="LoadForMemberAsync"/> does, together with its work breakdown and all work items.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <param name="id">The project id.</param>
    /// <param name="userId">The signed-in person's record id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    public static async Task<Project> LoadWithWorkBreakdownAsync(AppDomainContext context, Guid id, Guid userId, CancellationToken cancellationToken)
        => await context.Projects
            .AsSplitQuery()
            .Include(e => e.WorkBreakdown)
            .Where(e => e.Id == id && e.Members.Any(m => m.UserId == userId))
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

    /// <summary>
    /// Changes the work items of a project once per idempotency key, and starts over when another change was saved in between.
    /// </summary>
    /// <remarks>
    /// Changes of different items never conflict for the people making them: each attempt loads the current project, so the domain checks its rules on fresh data and nothing is overwritten.
    /// Membership is checked before the key, so a stored answer never reaches someone who has left the project.
    /// </remarks>
    /// <typeparam name="TAnswer">The type of the answer.</typeparam>
    /// <param name="context">The domain context.</param>
    /// <param name="keys">The stored answers.</param>
    /// <param name="projectId">The project id.</param>
    /// <param name="call">The request.</param>
    /// <param name="change">Changes the project and returns the answer. It runs once per attempt.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The answer of the change, or the first answer when the request is a repeat.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessConflictException">Code <see cref="WorkBreakdown.BusyErrorCode"/>: every attempt lost against another save.</exception>
    public static async Task<TAnswer> ChangeWorkBreakdownAsync<TAnswer>(AppDomainContext context, IdempotencyKeys keys, Guid projectId, IdempotentCall call, Func<Project, TAnswer> change, CancellationToken cancellationToken)
        where TAnswer : class
    {
        var attempt = 0;
        while (true)
        {
            attempt++;
            try
            {
                var project = await LoadWithWorkBreakdownAsync(context, projectId, call.UserId, cancellationToken);

                // Repeat of a stored request
                var earlierAnswer = await keys.FindAnswerAsync<TAnswer>(call, cancellationToken);
                if (earlierAnswer is not null)
                {
                    return earlierAnswer;
                }

                var answer = change(project);
                keys.Remember(call, answer);
                await context.SaveChangesAsync(cancellationToken);
                return answer;
            }
            catch (Exception exception) when (IsLostRace(exception))
            {
                if (attempt == MaxChangeAttempts)
                {
                    throw WorkBreakdown.BusyException(exception);
                }

                // Forget the refused state, so the next attempt reads everything again
                context.ChangeTracker.Clear();
            }
        }
    }

    /// <summary>
    /// Changes the estimation settings of a project, and starts over when another save of the project won the race.
    /// </summary>
    /// <remarks>
    /// The database compares every version of the project's row, so a rename saved at the same moment refuses this save although it concerns something else.
    /// The next attempt loads the current project, and the domain then tells whether the settings themselves changed.
    /// </remarks>
    /// <param name="context">The domain context.</param>
    /// <param name="id">The project id.</param>
    /// <param name="userId">The signed-in person's record id.</param>
    /// <param name="change">Changes the settings. It runs once per attempt.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The changed project.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessConflictException">Code <see cref="Project.EstimationSettingsChangedErrorCode"/>: the settings changed, or every attempt lost against another save.</exception>
    public static async Task<Project> ChangeEstimationSettingsAsync(AppDomainContext context, Guid id, Guid userId, Action<Project> change, CancellationToken cancellationToken)
    {
        var attempt = 0;
        while (true)
        {
            attempt++;
            try
            {
                var project = await LoadForMemberAsync(context, id, userId, cancellationToken);
                change(project);
                await context.SaveChangesAsync(cancellationToken);
                return project;
            }
            catch (Exception exception) when (IsLostRace(exception))
            {
                if (attempt == MaxChangeAttempts)
                {
                    throw Project.EstimationSettingsChangedException(exception);
                }

                // Forget the refused state, so the next attempt reads everything again
                context.ChangeTracker.Clear();
            }
        }
    }

    /// <summary>
    /// Runs a change again when SQL Server ended it to resolve a deadlock, as may happen to one that touches many rows.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <param name="change">Loads, changes and saves. It runs once per attempt.</param>
    /// <returns>A task that completes when the change is saved. It fails with the deadlock when every attempt met one.</returns>
    public static async Task RetryDeadlocksAsync(AppDomainContext context, Func<Task> change)
    {
        var attempt = 0;
        while (true)
        {
            attempt++;
            try
            {
                await change();
                return;
            }
            catch (Exception exception) when (attempt < MaxChangeAttempts && SqlDeadlock.IsVictim(exception))
            {
                // Forget the refused state, so the next attempt reads everything again
                context.ChangeTracker.Clear();
            }
        }
    }

    /// <summary>
    /// Saves the changes. When someone else saved the project in between, it throws the <c>ProjectChanged</c> error.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>A task that completes when the changes are saved.</returns>
    /// <exception cref="BusinessConflictException">Code <see cref="Project.ChangedErrorCode"/>: the version check passed, but another save won the race.</exception>
    public static async Task SaveAsync(AppDomainContext context, CancellationToken cancellationToken)
    {
        try
        {
            await context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException exception)
        {
            // The library answers this exception with 409 on its own, but under the generic Conflict code; clients match on ProjectChanged
            throw Project.ChangedException(exception);
        }
    }

    /// <summary>
    /// Saves a change of the project's areas. When someone else saved the project in between, it throws the <c>ProjectAreasChanged</c> error.
    /// </summary>
    /// <remarks>
    /// Every area change writes the project's <see cref="Project.AreasConcurrencyToken"/>, so of two area changes saved at the same moment only one succeeds.
    /// </remarks>
    /// <param name="context">The domain context.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>A task that completes when the changes are saved.</returns>
    /// <exception cref="BusinessConflictException">Code <see cref="Project.AreasChangedErrorCode"/>: the version checks passed, but another save won the race.</exception>
    public static async Task SaveAreasAsync(AppDomainContext context, CancellationToken cancellationToken)
    {
        try
        {
            await context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException exception)
        {
            throw Project.AreasChangedException(exception);
        }
    }

    // Another request changed the same data first, sent the same key first, or won a deadlock. None of them left a part of this attempt behind
    private static bool IsLostRace(Exception exception)
        => exception is DbUpdateConcurrencyException
            || (exception is DbUpdateException update && IdempotencyKeys.IsLostRace(update))
            || SqlDeadlock.IsVictim(exception);
}
