namespace Drozdimate.Business.Api.Users;

/// <summary>
/// Stable error codes of the Users module that callers react to, read from <c>BusinessRuleException.Code</c>.
/// </summary>
/// <remarks>
/// One code per thing that went wrong, not per rule: which rule failed is the message under the property in the details.
/// Any other failure carries the library's <c>InvalidObject</c> code.
/// </remarks>
public static class UserErrorCodes
{
    /// <summary>
    /// The reported e-mail address is missing, longer than <see cref="UserLimits.EmailMaxLength"/> or not an address.
    /// </summary>
    public const string EmailInvalid = "UserEmailInvalid";

    /// <summary>
    /// The reported e-mail address belongs to another user (a different issuer + subject).
    /// </summary>
    public const string EmailTaken = "UserEmailTaken";
}
