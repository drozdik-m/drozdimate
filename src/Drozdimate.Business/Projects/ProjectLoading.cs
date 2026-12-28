using Drozdimate.Business.Idempotency;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Infrastructure;
using Drozdimate.Infrastructure.Configurations.Projects;
using Drozdimate.Infrastructure.Databases;
using MartinDrozdik.DDD.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects;

/// <summary>
/// Loading and saving a project for a change, shared by the project commands.
/// </summary>
/// <remarks>
/// Whether the person is a member is not checked here: <see cref="AppDomainContext.MembershipFilterName"/> hides every other project.
/// </remarks>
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
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    public static async Task<Project> LoadForMemberAsync(AppDomainContext context, Guid id, CancellationToken cancellationToken)
        => await context.Projects
            .AsSplitQuery()
            .Where(e => e.Id == id)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

    /// <summary>
    /// Loads a project as <see cref="LoadForMemberAsync"/> does, together with its work breakdown and all work items.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <param name="id">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    public static async Task<Project> LoadWithWorkBreakdownAsync(AppDomainContext context, Guid id, CancellationToken cancellationToken)
        => await context.Projects
            .AsSplitQuery()
            .Include(e => e.WorkBreakdown)
            .Where(e => e.Id == id)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

    /// <summary>
    /// Loads a project as <see cref="LoadForMemberAsync"/> does, together with its documents, but without their contents.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <param name="id">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    public static async Task<Project> LoadWithDocumentsAsync(AppDomainContext context, Guid id, CancellationToken cancellationToken)
        => await context.Projects
            .AsSplitQuery()
            .Include(e => e.Documents)
            .Where(e => e.Id == id)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

    /// <summary>
    /// Loads a project as <see cref="LoadForMemberAsync"/> does, together with its boundaries.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <param name="id">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    public static async Task<Project> LoadWithBoundariesAsync(AppDomainContext context, Guid id, CancellationToken cancellationToken)
        => await context.Projects
            .AsSplitQuery()
            .Include(e => e.BoundaryList)
            .Where(e => e.Id == id)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

    /// <summary>
    /// Loads a project as <see cref="LoadWithBoundariesAsync"/> does, together with its documents, but without their contents.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <param name="id">The project id.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    public static async Task<Project> LoadWithBoundariesAndDocumentsAsync(AppDomainContext context, Guid id, CancellationToken cancellationToken)
        => await context.Projects
            .AsSplitQuery()
            .Include(e => e.BoundaryList)
            .Include(e => e.Documents)
            .Where(e => e.Id == id)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();

    /// <summary>
    /// Loads a project as <see cref="LoadForMemberAsync"/> does, together with its risks and the lists a change of them concerns.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <param name="id">The project id.</param>
    /// <param name="otherLists">The lists to load besides the risks.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The project.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    public static async Task<Project> LoadWithRisksAsync(AppDomainContext context, Guid id, ProjectLists otherLists, CancellationToken cancellationToken)
    {
        IQueryable<Project> projects = context.Projects
            .AsSplitQuery()
            .Include(e => e.RiskList);

        if (otherLists.HasFlag(ProjectLists.WorkItems))
        {
            projects = projects.Include(e => e.WorkBreakdown);
        }

        if (otherLists.HasFlag(ProjectLists.Boundaries))
        {
            projects = projects.Include(e => e.BoundaryList);
        }

        if (otherLists.HasFlag(ProjectLists.Documents))
        {
            projects = projects.Include(e => e.Documents);
        }

        return await projects
            .Where(e => e.Id == id)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProjectMapping.NotFound();
    }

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
    public static Task<TAnswer> ChangeWorkBreakdownAsync<TAnswer>(AppDomainContext context, IdempotencyKeys keys, Guid projectId, IdempotentCall call, Func<Project, TAnswer> change, CancellationToken cancellationToken)
        where TAnswer : class
        => ChangeOnceAsync(context, keys, () => LoadWithWorkBreakdownAsync(context, projectId, cancellationToken), call, change, WorkBreakdown.BusyException, cancellationToken);

    /// <summary>
    /// Changes the work items of a project as <see cref="ChangeWorkBreakdownAsync"/> does, for a change that also concerns the risks linked to them.
    /// </summary>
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
    public static Task<TAnswer> ChangeWorkBreakdownWithRisksAsync<TAnswer>(AppDomainContext context, IdempotencyKeys keys, Guid projectId, IdempotentCall call, Func<Project, TAnswer> change, CancellationToken cancellationToken)
        where TAnswer : class
        => ChangeOnceAsync(context, keys, () => LoadWithRisksAsync(context, projectId, ProjectLists.WorkItems, cancellationToken), call, change, WorkBreakdown.BusyException, cancellationToken);

    /// <summary>
    /// Changes the boundaries of a project as <see cref="ChangeWorkBreakdownAsync"/> does its work items. The documents are not loaded.
    /// </summary>
    /// <typeparam name="TAnswer">The type of the answer.</typeparam>
    /// <param name="context">The domain context.</param>
    /// <param name="keys">The stored answers.</param>
    /// <param name="projectId">The project id.</param>
    /// <param name="call">The request.</param>
    /// <param name="change">Changes the project and returns the answer. It runs once per attempt.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The answer of the change, or the first answer when the request is a repeat.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessConflictException">Code <see cref="BoundaryList.BusyErrorCode"/>: every attempt lost against another save.</exception>
    public static Task<TAnswer> ChangeBoundariesAsync<TAnswer>(AppDomainContext context, IdempotencyKeys keys, Guid projectId, IdempotentCall call, Func<Project, TAnswer> change, CancellationToken cancellationToken)
        where TAnswer : class
        => ChangeOnceAsync(context, keys, () => LoadWithBoundariesAsync(context, projectId, cancellationToken), call, change, BoundaryList.BusyException, cancellationToken);

    /// <summary>
    /// Changes the boundaries of a project as <see cref="ChangeBoundariesAsync"/> does, for a change that needs the documents to check a source.
    /// </summary>
    /// <typeparam name="TAnswer">The type of the answer.</typeparam>
    /// <param name="context">The domain context.</param>
    /// <param name="keys">The stored answers.</param>
    /// <param name="projectId">The project id.</param>
    /// <param name="call">The request.</param>
    /// <param name="change">Changes the project and returns the answer. It runs once per attempt.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The answer of the change, or the first answer when the request is a repeat.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessConflictException">Code <see cref="BoundaryList.BusyErrorCode"/>: every attempt lost against another save.</exception>
    public static Task<TAnswer> ChangeBoundariesWithDocumentsAsync<TAnswer>(AppDomainContext context, IdempotencyKeys keys, Guid projectId, IdempotentCall call, Func<Project, TAnswer> change, CancellationToken cancellationToken)
        where TAnswer : class
        => ChangeOnceAsync(context, keys, () => LoadWithBoundariesAndDocumentsAsync(context, projectId, cancellationToken), call, change, BoundaryList.BusyException, cancellationToken);

    /// <summary>
    /// Changes the boundaries of a project as <see cref="ChangeBoundariesAsync"/> does, for a change that also concerns the risks linked to them.
    /// </summary>
    /// <typeparam name="TAnswer">The type of the answer.</typeparam>
    /// <param name="context">The domain context.</param>
    /// <param name="keys">The stored answers.</param>
    /// <param name="projectId">The project id.</param>
    /// <param name="otherLists">The lists the change needs besides the boundaries and the risks.</param>
    /// <param name="call">The request.</param>
    /// <param name="change">Changes the project and returns the answer. It runs once per attempt.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The answer of the change, or the first answer when the request is a repeat.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessConflictException">Code <see cref="BoundaryList.BusyErrorCode"/>: every attempt lost against another save.</exception>
    public static Task<TAnswer> ChangeBoundariesWithRisksAsync<TAnswer>(AppDomainContext context, IdempotencyKeys keys, Guid projectId, ProjectLists otherLists, IdempotentCall call, Func<Project, TAnswer> change, CancellationToken cancellationToken)
        where TAnswer : class
        => ChangeOnceAsync(context, keys, () => LoadWithRisksAsync(context, projectId, ProjectLists.Boundaries | otherLists, cancellationToken), call, change, BoundaryList.BusyException, cancellationToken);

    /// <summary>
    /// Changes the risks of a project as <see cref="ChangeWorkBreakdownAsync"/> does its work items.
    /// </summary>
    /// <typeparam name="TAnswer">The type of the answer.</typeparam>
    /// <param name="context">The domain context.</param>
    /// <param name="keys">The stored answers.</param>
    /// <param name="projectId">The project id.</param>
    /// <param name="otherLists">The lists the change checks a link against; <see cref="ProjectLists.None"/> for a change without links.</param>
    /// <param name="call">The request.</param>
    /// <param name="change">Changes the project and returns the answer. It runs once per attempt.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The answer of the change, or the first answer when the request is a repeat.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessConflictException">Code <see cref="RiskList.BusyErrorCode"/>: every attempt lost against another save.</exception>
    public static Task<TAnswer> ChangeRisksAsync<TAnswer>(AppDomainContext context, IdempotencyKeys keys, Guid projectId, ProjectLists otherLists, IdempotentCall call, Func<Project, TAnswer> change, CancellationToken cancellationToken)
        where TAnswer : class
        => ChangeOnceAsync(context, keys, () => LoadWithRisksAsync(context, projectId, otherLists, cancellationToken), call, change, RiskList.BusyException, cancellationToken);

    /// <summary>
    /// Changes the documents of a project, and starts over when another change was saved in between.
    /// </summary>
    /// <remarks>
    /// The database compares the versions of every row a save writes, so changes also collide that do not concern each other, such as a mark and a save of one document.
    /// Each attempt loads the current documents, and the domain then tells whether the conflict is a real one.
    /// </remarks>
    /// <typeparam name="TAnswer">The type of the answer.</typeparam>
    /// <param name="context">The domain context.</param>
    /// <param name="projectId">The project id.</param>
    /// <param name="change">Changes the project and builds the answer, before the save. It runs once per attempt.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The answer of the change.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessConflictException">Code <see cref="Project.DocumentsBusyErrorCode"/>: every attempt lost against another save.</exception>
    /// <exception cref="BusinessRuleValidationException">Code <see cref="Project.DocumentNameTakenErrorCode"/>: the database takes the name for one that is in use, although the domain does not.</exception>
    public static Task<TAnswer> ChangeDocumentsAsync<TAnswer>(AppDomainContext context, Guid projectId, Func<Project, Task<TAnswer>> change, CancellationToken cancellationToken)
        => ChangeDocumentsAsync(context, () => LoadWithDocumentsAsync(context, projectId, cancellationToken), change, cancellationToken);

    /// <summary>
    /// Changes the documents of a project as the other overload does, for a change that also concerns the boundaries.
    /// </summary>
    /// <typeparam name="TAnswer">The type of the answer.</typeparam>
    /// <param name="context">The domain context.</param>
    /// <param name="projectId">The project id.</param>
    /// <param name="change">Changes the project and builds the answer, before the save. It runs once per attempt.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The answer of the change.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessConflictException">Code <see cref="Project.DocumentsBusyErrorCode"/>: every attempt lost against another save.</exception>
    public static Task<TAnswer> ChangeDocumentsWithBoundariesAsync<TAnswer>(AppDomainContext context, Guid projectId, Func<Project, Task<TAnswer>> change, CancellationToken cancellationToken)
        => ChangeDocumentsAsync(context, () => LoadWithBoundariesAndDocumentsAsync(context, projectId, cancellationToken), change, cancellationToken);

    /// <summary>
    /// Changes the estimation settings of a project, and starts over when another save of the project won the race.
    /// </summary>
    /// <remarks>
    /// The database compares every version of the project's row, so a rename saved at the same moment refuses this save although it concerns something else.
    /// The next attempt loads the current project, and the domain then tells whether the settings themselves changed.
    /// </remarks>
    /// <param name="context">The domain context.</param>
    /// <param name="id">The project id.</param>
    /// <param name="change">Changes the settings. It runs once per attempt.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The changed project.</returns>
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessConflictException">Code <see cref="Project.EstimationSettingsChangedErrorCode"/>: the settings changed, or every attempt lost against another save.</exception>
    public static Task<Project> ChangeEstimationSettingsAsync(AppDomainContext context, Guid id, Action<Project> change, CancellationToken cancellationToken)
        => RetryLostRacesAsync(
            context,
            async () =>
            {
                var project = await LoadForMemberAsync(context, id, cancellationToken);
                change(project);
                await context.SaveChangesAsync(cancellationToken);
                return project;
            },
            Project.EstimationSettingsChangedException);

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
        catch (DbUpdateException exception) when (exception is DbUpdateConcurrencyException || IsRiskLinkBroken(exception))
        {
            // The library answers a concurrency exception with 409 on its own, but under the generic Conflict code; clients match on ProjectChanged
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
        catch (DbUpdateException exception) when (exception is DbUpdateConcurrencyException || IsRiskLinkBroken(exception))
        {
            throw Project.AreasChangedException(exception);
        }
    }

    private static Task<TAnswer> ChangeOnceAsync<TAnswer>(
        AppDomainContext context,
        IdempotencyKeys keys,
        Func<Task<Project>> load,
        IdempotentCall call,
        Func<Project, TAnswer> change,
        Func<Exception, Exception> toBusyError,
        CancellationToken cancellationToken)
        where TAnswer : class
        => RetryLostRacesAsync(
            context,
            async () =>
            {
                var project = await load();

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
            },
            toBusyError);

    private static Task<TAnswer> ChangeDocumentsAsync<TAnswer>(AppDomainContext context, Func<Task<Project>> load, Func<Project, Task<TAnswer>> change, CancellationToken cancellationToken)
        => RetryLostRacesAsync(
            context,
            async () =>
            {
                var project = await load();
                var answer = await change(project);
                await context.SaveChangesAsync(cancellationToken);
                return answer;
            },
            exception => IsDocumentNameTaken(exception) ? Project.DocumentNameTakenException(exception) : Project.DocumentsBusyException(exception));

    /// <summary>
    /// Runs a change again when it lost against another one, a limited number of times.
    /// </summary>
    /// <typeparam name="TAnswer">The type of the answer.</typeparam>
    /// <param name="context">The domain context.</param>
    /// <param name="change">Loads, changes and saves. It runs once per attempt.</param>
    /// <param name="toError">The error to throw when the last attempt lost too, built from the database's exception.</param>
    /// <returns>The answer of the change.</returns>
    private static async Task<TAnswer> RetryLostRacesAsync<TAnswer>(AppDomainContext context, Func<Task<TAnswer>> change, Func<Exception, Exception> toError)
    {
        var attempt = 0;
        while (true)
        {
            attempt++;
            try
            {
                return await change();
            }
            catch (Exception exception) when (IsLostRace(exception))
            {
                if (attempt == MaxChangeAttempts)
                {
                    throw toError(exception);
                }

                // Forget the refused state, so the next attempt reads everything again
                context.ChangeTracker.Clear();
            }
        }
    }

    // Another request changed the same data first, sent the same key first, took the same document name first, linked a risk or deleted what it links to, or won a deadlock.
    // None of them left a part of this attempt behind
    private static bool IsLostRace(Exception exception)
        => exception is DbUpdateConcurrencyException
            || (exception is DbUpdateException update && IdempotencyKeys.IsLostRace(update))
            || IsDocumentNameTaken(exception)
            || IsRiskLinkBroken(exception)
            || SqlDeadlock.IsVictim(exception);

    // One member linked a risk while another deleted its work item or boundary. No version tells, because neither save writes a row the other one checks
    private static bool IsRiskLinkBroken(Exception exception)
        => exception is DbUpdateException update
            && (SqlForeignKeyViolation.IsViolation(update, ProjectRiskConfiguration.WorkItemForeignKeyName)
                || SqlForeignKeyViolation.IsViolation(update, ProjectRiskConfiguration.BoundaryForeignKeyName));

    private static bool IsDocumentNameTaken(Exception exception)
        => exception is DbUpdateException update && SqlUniqueViolation.IsViolation(update, ProjectDocumentConfiguration.ProjectNameIndexName);
}
