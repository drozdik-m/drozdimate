namespace Drozdimate.Server.Authentication;

/// <summary>
/// Limits where the browser goes after sign-in, so a link cannot send a person to another site (spec FR-004).
/// </summary>
public static class ReturnUrl
{
    /// <summary>
    /// Where the browser goes when the requested address is not allowed.
    /// </summary>
    public const string Default = "/";

    /// <summary>
    /// Tells whether <paramref name="url"/> is a path on this site.
    /// </summary>
    /// <remarks>
    /// A path starts with one <c>/</c>. Browsers read <c>//host</c> and <c>/\host</c> as another site.
    /// </remarks>
    /// <param name="url">The requested address.</param>
    /// <returns><see langword="true"/> for a local path.</returns>
    public static bool IsLocal(string? url)
    {
        if (string.IsNullOrEmpty(url) || url[0] != '/')
        {
            return false;
        }

        if (url.Length > 1 && (url[1] == '/' || url[1] == '\\'))
        {
            return false;
        }

        return !url.Any(char.IsControl);
    }

    /// <summary>
    /// Returns <paramref name="url"/> when it is a local path, otherwise <see cref="Default"/>.
    /// </summary>
    /// <param name="url">The requested address.</param>
    /// <returns>A safe address.</returns>
    public static string OrDefault(string? url) => IsLocal(url) ? url! : Default;
}
