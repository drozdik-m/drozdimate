using System.Buffers;

namespace Drozdimate.Domain.Projects.Documents;

/// <summary>
/// The characters that end a line in some program or other.
/// </summary>
internal static class LineBreaks
{
    /// <summary>
    /// Every kind of line break: line feed, vertical tab, form feed, carriage return, next line, line separator and paragraph separator.
    /// </summary>
    public const string Characters = "\n\v\f\r\u0085\u2028\u2029";

    private static readonly SearchValues<char> Values = SearchValues.Create(Characters);

    /// <summary>
    /// Tells whether a text is on one line.
    /// </summary>
    /// <param name="value">The text.</param>
    /// <returns><see langword="true"/> when it has no line break of any kind.</returns>
    public static bool AreMissingIn(string value) => !value.AsSpan().ContainsAny(Values);
}
