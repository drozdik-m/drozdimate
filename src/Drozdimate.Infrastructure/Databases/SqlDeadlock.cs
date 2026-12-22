using Microsoft.Data.SqlClient;

namespace Drozdimate.Infrastructure.Databases;

/// <summary>
/// Recognises work that SQL Server gave up to end a deadlock.
/// </summary>
public static class SqlDeadlock
{
    // The transaction was chosen as the deadlock victim
    private const int VictimNumber = 1205;

    /// <summary>
    /// Tells whether <paramref name="exception"/> comes from being the victim of a deadlock.
    /// </summary>
    /// <remarks>
    /// The server rolled the victim back completely, so the same work may run again.
    /// A query throws the <see cref="SqlException"/> itself, while EF wraps the one of a save.
    /// </remarks>
    /// <param name="exception">The exception of a query or a save.</param>
    /// <returns><see langword="true"/> when running the work again is safe and likely to succeed.</returns>
    public static bool IsVictim(Exception exception)
    {
        for (var current = exception; current is not null; current = current.InnerException)
        {
            if (current is SqlException { Number: VictimNumber })
            {
                return true;
            }
        }

        return false;
    }
}
