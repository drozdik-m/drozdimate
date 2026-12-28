using System.Reflection;
using Microsoft.Data.SqlClient;

namespace Drozdimate.Server.Tests.Errors;

/// <summary>
/// Builds <see cref="SqlException"/>s with chosen error numbers, which SqlClient offers no public way to do.
/// </summary>
/// <remarks>
/// Uses the internal constructors of SqlClient 7. If an upgrade renames them, these helpers fail loudly rather than the tests passing.
/// </remarks>
internal static class SqlExceptions
{
    private const BindingFlags NonPublic = BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static;

    /// <summary>
    /// Creates a <see cref="SqlException"/> carrying one error with <paramref name="number"/>.
    /// </summary>
    /// <param name="number">The SQL Server or network error number.</param>
    /// <param name="errorClass">The severity; 20 and above ends the connection.</param>
    /// <param name="message">The server's message, or <see langword="null"/> for one that only repeats the number.</param>
    /// <returns>The exception.</returns>
    public static SqlException WithNumber(int number, byte errorClass = 20, string? message = null)
    {
        var errorConstructor = typeof(SqlError).GetConstructor(
            NonPublic,
            [typeof(int), typeof(byte), typeof(byte), typeof(string), typeof(string), typeof(string), typeof(int), typeof(Exception)])
            ?? throw new InvalidOperationException("SqlClient no longer has the SqlError constructor these tests use.");
        var error = (SqlError)errorConstructor.Invoke([number, (byte)0, errorClass, "server", message ?? $"Error {number}", string.Empty, 0, null]);

        var errors = (SqlErrorCollection)(typeof(SqlErrorCollection).GetConstructor(NonPublic, Type.EmptyTypes)
            ?? throw new InvalidOperationException("SqlClient no longer has the SqlErrorCollection constructor these tests use."))
            .Invoke(null);
        (typeof(SqlErrorCollection).GetMethod("Add", NonPublic, [typeof(SqlError)])
            ?? throw new InvalidOperationException("SqlClient no longer has SqlErrorCollection.Add."))
            .Invoke(errors, [error]);

        var create = typeof(SqlException).GetMethod("CreateException", NonPublic, [typeof(SqlErrorCollection), typeof(string)])
            ?? throw new InvalidOperationException("SqlClient no longer has SqlException.CreateException.");
        return (SqlException)create.Invoke(null, [errors, "17.0.0"])!;
    }
}
