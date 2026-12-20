namespace Drozdimate.Business.Api.Users;

/// <summary>
/// Length limits of user data; equal to the domain constants and the <c>[users].[User]</c> columns.
/// </summary>
public static class UserLimits
{
    /// <summary>
    /// The longest issuer URI.
    /// </summary>
    public const int IssuerMaxLength = 300;

    /// <summary>
    /// The longest subject.
    /// </summary>
    public const int SubjectMaxLength = 255;

    /// <summary>
    /// The longest e-mail address.
    /// </summary>
    public const int EmailMaxLength = 254;

    /// <summary>
    /// The longest display name kept.
    /// </summary>
    public const int DisplayNameMaxLength = 200;
}
