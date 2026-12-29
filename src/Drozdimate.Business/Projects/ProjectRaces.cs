using Drozdimate.Business.Api.Projects;
using Drozdimate.Domain.Projects;
using Drozdimate.Infrastructure.Configurations.Projects;
using Drozdimate.Infrastructure.Databases;
using Drozdimate.Infrastructure.Idempotency;
using MartinDrozdik.DDD.Errors;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Extensions;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects;

/// <summary>
/// Recognises project changes that failed only because of another one at the same moment.
/// </summary>
/// <remarks>
/// The database compares the version of every row a save writes, so changes also collide that do not concern each other, such as a rename and a save of the estimation settings.
/// A new attempt loads the current project, and the domain then tells whether the conflict is a real one.
/// </remarks>
internal static class ProjectRaces
{
    /// <summary>
    /// Tells whether a change lost against another one: it changed the same data first, sent the same idempotency key first, took the same document name first, linked a risk or deleted what it links to, or won a deadlock.
    /// </summary>
    /// <param name="exception">The exception of the change.</param>
    /// <returns><see langword="true"/> when nothing of the change was stored and it may run again.</returns>
    public static bool IsLost(Exception exception)
        => IsStale(exception)
            || IsKeyTaken(exception)
            || IsDocumentNameTaken(exception)
            || SqlDeadlock.IsVictim(exception);

    /// <summary>
    /// Tells whether a save was based on data that someone else changed since it was loaded.
    /// </summary>
    /// <param name="exception">The exception of the save.</param>
    /// <returns><see langword="true"/> for a changed version and for a risk whose work item or boundary is gone.</returns>
    public static bool IsStale(Exception exception)
        => exception is DbUpdateConcurrencyException || IsRiskLinkBroken(exception);

    /// <summary>
    /// Builds the error for a change that lost every attempt.
    /// </summary>
    /// <param name="exception">The exception of the last attempt.</param>
    /// <returns>The error for a taken document name when only the database takes the name for one in use, otherwise the one with code <see cref="ProjectErrorCodes.Busy"/>.</returns>
    public static Exception ToError(Exception exception)
        => IsDocumentNameTaken(exception) ? Project.DocumentNameTakenException(exception) : BusyException(exception);

    private static BusinessConflictException BusyException(Exception cause)
        => new ErrorBuilder()
            .WithCode(ProjectErrorCodes.Busy)
            .WithMessage("Others are changing this project right now. Nothing was changed, please try again.")
            .WithCause(cause)
            .BuildConflictException();

    // One member linked a risk while another deleted its work item or boundary. No version tells, because neither save writes a row the other one checks
    private static bool IsRiskLinkBroken(Exception exception)
        => exception is DbUpdateException update
            && (SqlForeignKeyViolation.IsViolation(update, ProjectRiskConfiguration.WorkItemForeignKeyName)
                || SqlForeignKeyViolation.IsViolation(update, ProjectRiskConfiguration.BoundaryForeignKeyName));

    private static bool IsKeyTaken(Exception exception)
        => exception is DbUpdateException update && SqlUniqueViolation.IsViolation(update, IdempotentRequestConfiguration.UserKeyIndexName);

    private static bool IsDocumentNameTaken(Exception exception)
        => exception is DbUpdateException update && SqlUniqueViolation.IsViolation(update, ProjectDocumentConfiguration.ProjectNameIndexName);
}
