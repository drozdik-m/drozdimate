namespace Drozdimate.Server.Authentication;

/// <summary>
/// Why a sign-in failed. The frontend's "sign-in failed" page shows a text for each code (research R-09).
/// </summary>
public static class SignInFailureReason
{
    /// <summary>
    /// The person cancelled at the identity provider.
    /// </summary>
    public const string Cancelled = "cancelled";

    /// <summary>
    /// The identity provider returned an error, or its answer did not validate.
    /// </summary>
    public const string ProviderError = "provider-error";

    /// <summary>
    /// The identity provider could not be reached.
    /// </summary>
    public const string ProviderUnreachable = "provider-unreachable";

    /// <summary>
    /// The account has no usable e-mail address.
    /// </summary>
    public const string EmailMissing = "email-missing";

    /// <summary>
    /// The e-mail address belongs to another person's record.
    /// </summary>
    public const string EmailTaken = "email-taken";

    /// <summary>
    /// The frontend page that explains a failed sign-in.
    /// </summary>
    public const string PagePath = "/sign-in-failed";

    /// <summary>
    /// Builds the address of the "sign-in failed" page for <paramref name="reason"/>.
    /// </summary>
    /// <param name="reason">One of the codes in this class.</param>
    /// <returns>The page address with the reason.</returns>
    public static string ToUrl(string reason) => $"{PagePath}?reason={Uri.EscapeDataString(reason)}";
}
