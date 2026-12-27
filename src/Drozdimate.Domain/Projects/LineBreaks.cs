using System.Buffers;

namespace Drozdimate.Domain.Projects;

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

    /// <summary>
    /// Splits a text at every kind of line break. A carriage return followed by a line feed is one.
    /// </summary>
    /// <param name="value">The text.</param>
    /// <returns>The lines, also empty ones.</returns>
    public static string[] Split(string value)
        => value.ReplaceLineEndings("\n").Replace('\v', '\n').Split('\n'); // ReplaceLineEndings knows every kind but the vertical tab

    /// <summary>
    /// Puts a text on one line: every line break becomes one space, also a carriage return followed by a line feed.
    /// </summary>
    /// <param name="value">The text.</param>
    /// <returns>The text without line breaks.</returns>
    public static string ReplaceWithSpaces(string value)
        => value.ReplaceLineEndings(" ").Replace('\v', ' '); // ReplaceLineEndings knows every kind but the vertical tab
}
