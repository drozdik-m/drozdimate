using Drozdimate.Business.Api.Projects;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Variants;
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
    /// The constraints that a change can break although the domain allowed it, each with the error for a change that broke it in every attempt.
    /// </summary>
    /// <remarks>
    /// The domain checks the same rules on the data it loaded, so usually someone else was faster, and a new attempt tells.
    /// The database also takes a few names for equal that the domain does not, such as "Strasse" and "Straße". No attempt can store those.
    /// </remarks>
    private static readonly (string Name, Func<Exception, Exception> ToError)[] Constraints =
    [
        // Two members chose the same name
        (ProjectAreaConfiguration.ProjectNameIndexName, Project.AreaNameTakenException),
        (ProjectDocumentConfiguration.ProjectNameIndexName, Project.DocumentNameTakenException),
        (ProjectModuleConfiguration.PlanNameIndexName, VariantPlan.ModuleNameTakenException),
        (ProjectVariantConfiguration.PlanNameIndexName, VariantPlan.VariantNameTakenException),

        // Two members added the same module to a variant, or one request arrived twice
        (ProjectVariantModuleConfiguration.VariantModuleIndexName, BusyException),
        (IdempotentRequestConfiguration.UserKeyIndexName, BusyException),

        // One member linked an entry to something that another one deleted. No version tells, because neither save writes a row the other one checks
        (ProjectRiskConfiguration.WorkItemForeignKeyName, BusyException),
        (ProjectRiskConfiguration.BoundaryForeignKeyName, BusyException),
        (ProjectRiskConfiguration.ModuleForeignKeyName, BusyException),
        (ProjectWorkItemConfiguration.ModuleForeignKeyName, BusyException),
        (ProjectBoundaryConfiguration.ModuleForeignKeyName, BusyException),
        (ProjectVariantModuleConfiguration.ModuleForeignKeyName, BusyException),
    ];

    /// <summary>
    /// Tells whether a change lost against another one: it was based on data that someone else changed since, broke one of the <see cref="Constraints"/>, or was the victim of a deadlock.
    /// </summary>
    /// <param name="exception">The exception of the change.</param>
    /// <returns><see langword="true"/> when nothing of the change was stored and it may run again.</returns>
    public static bool IsLost(Exception exception)
        => exception is DbUpdateConcurrencyException
            || Constraints.Any(e => IsBroken(e.Name, exception))
            || SqlDeadlock.IsVictim(exception);

    /// <summary>
    /// Builds the error for a change that lost every attempt.
    /// </summary>
    /// <param name="exception">The exception of the last attempt.</param>
    /// <returns>The error of the broken constraint, otherwise the one with code <see cref="ProjectErrorCodes.Busy"/>.</returns>
    public static Exception ToError(Exception exception)
    {
        var toError = Constraints.FirstOrDefault(e => IsBroken(e.Name, exception)).ToError ?? BusyException;
        return toError(exception);
    }

    private static BusinessConflictException BusyException(Exception cause)
        => new ErrorBuilder()
            .WithCode(ProjectErrorCodes.Busy)
            .WithMessage("Others are changing this project right now. Nothing was changed, please try again.")
            .WithCause(cause)
            .BuildConflictException();

    private static bool IsBroken(string constraint, Exception exception)
        => exception is DbUpdateException update
            && (SqlUniqueViolation.IsViolation(update, constraint) || SqlForeignKeyViolation.IsViolation(update, constraint));
}
