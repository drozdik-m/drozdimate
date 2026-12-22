using System.Data.Common;
using Drozdimate.Server.Tests.Errors;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// Fails commands containing a text as SQL Server does for a deadlock victim.
/// </summary>
/// <param name="sql">The text.</param>
/// <param name="deadlocks">How many commands fail.</param>
/// <param name="letThrough">How many commands containing the text run normally before the first one fails.</param>
internal sealed class DeadlockInterceptor(string sql, int deadlocks, int letThrough = 0) : DbCommandInterceptor
{
    /// <summary>
    /// Gets how many commands have failed.
    /// </summary>
    public int Thrown { get; private set; }

    /// <summary>
    /// Gets how many commands containing the text have run normally.
    /// </summary>
    public int Passed { get; private set; }

    /// <inheritdoc />
    public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
        DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
    {
        if (command.CommandText.Contains(sql, StringComparison.Ordinal))
        {
            if (Passed >= letThrough && Thrown < deadlocks)
            {
                Thrown++;
                throw SqlExceptions.WithNumber(1205, errorClass: 13);
            }

            Passed++;
        }

        return base.ReaderExecutingAsync(command, eventData, result, cancellationToken);
    }
}
