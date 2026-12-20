using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Infrastructure.Databases;

/// <summary>
/// Recognises a save that SQL Server rejected because it would duplicate a unique key.
/// </summary>
public static class SqlUniqueViolation
{
    // 2601: duplicate key in a unique index; 2627: violation of a unique constraint or primary key
    private static readonly int[] UniqueViolationNumbers = [2601, 2627];

    /// <summary>
    /// Tells whether <paramref name="exception"/> is a unique-key violation, optionally of one named index.
    /// </summary>
    /// <remarks>
    /// The index name is looked up in the server's message, which names it in every server language.
    /// </remarks>
    /// <param name="exception">The exception from <c>SaveChangesAsync</c>.</param>
    /// <param name="indexName">The index to match, or <see langword="null"/> for any unique index.</param>
    /// <returns><see langword="true"/> when the save broke a unique key (of <paramref name="indexName"/>, when given).</returns>
    public static bool IsViolation(DbUpdateException exception, string? indexName = null)
    {
        ArgumentNullException.ThrowIfNull(exception);

        if (exception.InnerException is not SqlException sqlException
            || !sqlException.Errors.Cast<SqlError>().Any(e => UniqueViolationNumbers.Contains(e.Number)))
        {
            return false;
        }

        return indexName is null || sqlException.Message.Contains(indexName, StringComparison.Ordinal);
    }
}
