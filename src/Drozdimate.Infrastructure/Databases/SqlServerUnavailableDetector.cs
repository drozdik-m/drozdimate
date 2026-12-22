using MartinDrozdik.DDD.Web.Middlewares.Exceptions;
using Microsoft.Data.SqlClient;

namespace Drozdimate.Infrastructure.Databases;

/// <summary>
/// Recognises SQL Server errors that mean the database cannot be reached, so the library's
/// <see cref="DatabaseUnavailableExceptionHandler"/> answers 503 with a retry hint instead of 500 (research R-13).
/// </summary>
/// <remarks>
/// Only connection failures count. An error in the query itself, a deadlock or a unique-key violation is not "unavailable".
/// The handler walks the inner-exception chain and recognises exhausted EF Core retries itself.
/// </remarks>
public sealed class SqlServerUnavailableDetector : IDatabaseUnavailableDetector
{
    /// <summary>
    /// SQL Server and network error numbers that mean "no connection", not "the query was wrong".
    /// </summary>
    public static readonly IReadOnlySet<int> ConnectionErrorNumbers = new HashSet<int>
    {
        -2, // timeout
        2, // server not found or not accessible
        40, // could not open a connection
        53, // network path not found
        64, // connection dropped
        121, // semaphore timeout
        233, // no process at the other end of the pipe
        258, // timed out waiting while connecting
        4060, // database cannot be opened
        10053, // connection aborted
        10054, // connection reset
        10060, // connection timed out
        10061, // connection refused
        11001, // host not found
        18456, // login failed
        40613, // Azure SQL database unavailable
    };

    // SqlClient's severity for errors that end the connection
    private const byte FatalConnectionClass = 20;

    /// <inheritdoc />
    public bool IsUnavailable(Exception exception)
        => exception is SqlException sql
            && sql.Errors.Cast<SqlError>().Any(IsConnectionError);

    // On Linux SqlClient reports some network failures, such as a refused connection, with number 0.
    // The class tells them from other errors without a number, such as a cancelled query (class 11).
    private static bool IsConnectionError(SqlError error)
        => ConnectionErrorNumbers.Contains(error.Number)
            || (error.Number == 0 && error.Class >= FatalConnectionClass);
}
