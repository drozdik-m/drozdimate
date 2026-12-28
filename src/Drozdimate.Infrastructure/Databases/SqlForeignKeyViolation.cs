using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Infrastructure.Databases;

/// <summary>
/// Recognises a save that SQL Server rejected because it would leave a reference to a missing row.
/// </summary>
public static class SqlForeignKeyViolation
{
    // SQL Server uses this number for foreign keys and check constraints alike, so the name of the constraint decides
    private const int ConstraintViolationNumber = 547;

    /// <summary>
    /// Tells whether <paramref name="exception"/> is a violation of one named foreign key, by a new reference or by the delete of a referenced row.
    /// </summary>
    /// <remarks>
    /// The name is looked up in the server's message, which names it in every server language.
    /// </remarks>
    /// <param name="exception">The exception from <c>SaveChangesAsync</c>.</param>
    /// <param name="constraintName">The foreign key to match.</param>
    /// <returns><see langword="true"/> when the save broke <paramref name="constraintName"/>.</returns>
    public static bool IsViolation(DbUpdateException exception, string constraintName)
    {
        ArgumentNullException.ThrowIfNull(exception);
        ArgumentException.ThrowIfNullOrEmpty(constraintName);

        return exception.InnerException is SqlException sqlException
            && sqlException.Errors.Cast<SqlError>().Any(e => e.Number == ConstraintViolationNumber && e.Message.Contains(constraintName, StringComparison.Ordinal));
    }
}
