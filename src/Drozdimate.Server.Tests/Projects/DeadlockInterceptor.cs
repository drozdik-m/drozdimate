using System.Data.Common;
using Drozdimate.Server.Tests.Errors;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// Fails the first commands containing a text as SQL Server does for a deadlock victim.
/// </summary>
/// <param name="sql">The text.</param>
/// <param name="deadlocks">How many commands fail.</param>
internal sealed class DeadlockInterceptor(string sql, int deadlocks) : DbCommandInterceptor
{
    /// <summary>
    /// Gets how many commands have failed.
    /// </summary>
    public int Thrown { get; private set; }

    /// <inheritdoc />
    public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
        DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
    {
        if (Thrown < deadlocks && command.CommandText.Contains(sql, StringComparison.Ordinal))
        {
            Thrown++;
            throw SqlExceptions.WithNumber(1205, errorClass: 13);
        }

        return base.ReaderExecutingAsync(command, eventData, result, cancellationToken);
    }
}
