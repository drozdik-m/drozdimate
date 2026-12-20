using FluentValidation;

namespace Drozdimate.Business.Api.Users;

/// <summary>
/// What a validated ID token says about the person who just signed in.
/// </summary>
/// <remarks>
/// The input of the sign-in command, filled from the token by the server. It is not an HTTP contract.
/// </remarks>
public class RecordSignInRequest
{
    /// <summary>
    /// Gets or sets the token's issuer (<c>iss</c>).
    /// </summary>
    public required string Issuer { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the token's subject (<c>sub</c>).
    /// </summary>
    public required string Subject { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the reported e-mail address (<c>email</c>), if any.
    /// </summary>
    public string? Email { get; set; }

    /// <summary>
    /// Gets or sets the reported name (<c>name</c>), if any.
    /// </summary>
    public string? DisplayName { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="RecordSignInRequest"/>; the domain checks the values themselves.
/// </summary>
/// <remarks>
/// The e-mail address is left to the domain, whose <see cref="UserErrorCodes.EmailInvalid"/> sign-in reacts to.
/// Failures here carry the library's <c>InvalidObject</c> code.
/// </remarks>
public class RecordSignInRequestValidator : AbstractValidator<RecordSignInRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RecordSignInRequestValidator"/> class.
    /// </summary>
    public RecordSignInRequestValidator()
    {
        RuleFor(x => x.Issuer)
            .NotEmpty();
        RuleFor(x => x.Issuer)
            .MaximumLength(UserLimits.IssuerMaxLength);
        RuleFor(x => x.Subject)
            .NotEmpty();
        RuleFor(x => x.Subject)
            .MaximumLength(UserLimits.SubjectMaxLength);
    }
}
