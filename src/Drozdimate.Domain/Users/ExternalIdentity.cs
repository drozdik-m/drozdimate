using FluentValidation;
using MartinDrozdik.DDD.Extensions;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Users;

/// <summary>
/// How an identity provider names a person: the provider's issuer plus the subject it assigned.
/// </summary>
/// <remarks>
/// This pair is the person's key. E-mail and name are profile data and can change at the provider.
/// Both parts compare case-sensitively, because providers treat subjects that way.
/// </remarks>
public class ExternalIdentity : ValueObject
{
    /// <summary>
    /// The longest issuer URI accepted.
    /// </summary>
    public const int IssuerMaxLength = 300;

    /// <summary>
    /// The longest subject accepted.
    /// </summary>
    public const int SubjectMaxLength = 255;

    private ExternalIdentity(string issuer, string subject)
    {
        Issuer = issuer;
        Subject = subject;
    }

    /// <summary>
    /// Gets the identity provider's issuer, an absolute URI such as <c>https://login.microsoftonline.com/&lt;tenant&gt;/v2.0</c>.
    /// </summary>
    public string Issuer { get; }

    /// <summary>
    /// Gets the identifier the provider assigned to the person, kept exactly as sent.
    /// </summary>
    public string Subject { get; }

    /// <summary>
    /// Creates the identity from the <c>iss</c> and <c>sub</c> claims of a validated token.
    /// </summary>
    /// <param name="issuer">The issuer.</param>
    /// <param name="subject">The subject.</param>
    /// <returns>The identity.</returns>
    public static ExternalIdentity Create(string? issuer, string? subject)
    {
        var result = new ExternalIdentity(issuer ?? string.Empty, subject ?? string.Empty);
        Validator.Instance.ValidateAndThrowBusiness(result);
        return result;
    }

    /// <summary>
    /// A valid stand-in that EF Core overwrites when it materialises a <see cref="User"/>.
    /// </summary>
    /// <returns>The placeholder identity.</returns>
    internal static ExternalIdentity Placeholder() => new("https://placeholder.invalid/", "placeholder");

    /// <inheritdoc />
    protected override IEnumerable<object?> GetEqualityComponents()
    {
        yield return Issuer;
        yield return Subject;
    }

    private sealed class Validator : AbstractValidator<ExternalIdentity>
    {
        public Validator()
        {
            RuleFor(e => e.Issuer)
                .Must(e => !string.IsNullOrWhiteSpace(e))
                .WithMessage("The identity provider sent no issuer.");
            RuleFor(e => e.Issuer)
                .MaximumLength(IssuerMaxLength)
                .WithMessage($"The issuer cannot be longer than {IssuerMaxLength} characters.");
            RuleFor(e => e.Issuer)
                .Must(IsAbsoluteHttpUri)
                .When(e => !string.IsNullOrWhiteSpace(e.Issuer))
                .WithMessage("The issuer must be an absolute HTTP or HTTPS URI.");
            RuleFor(e => e.Subject)
                .Must(e => !string.IsNullOrWhiteSpace(e))
                .WithMessage("The identity provider sent no subject.");
            RuleFor(e => e.Subject)
                .MaximumLength(SubjectMaxLength)
                .WithMessage($"The subject cannot be longer than {SubjectMaxLength} characters.");
        }

        public static Validator Instance { get; } = new();

        // The scheme matters: on Linux "/realms/x" parses as the absolute URI file:///realms/x
        private static bool IsAbsoluteHttpUri(string value)
            => Uri.TryCreate(value, UriKind.Absolute, out var uri)
                && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
    }
}
