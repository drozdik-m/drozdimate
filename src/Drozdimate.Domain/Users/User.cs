using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Users;

/// <summary>
/// A person who has signed in to Drozdimate at least once.
/// </summary>
/// <remarks>
/// The identity provider owns the account, the password and the roles.
/// Drozdimate keeps this record so later features can attach data to the person.
/// E-mail uniqueness spans users, so the sign-in command checks it; the database index is the backstop.
/// </remarks>
public class User : IAggregateRoot<Guid>
{
    private User()
    {
    }

    /// <inheritdoc />
    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets how the identity provider names the person. It never changes.
    /// </summary>
    public ExternalIdentity Identity { get; private set; } = ExternalIdentity.Placeholder();

    /// <summary>
    /// Gets the e-mail address the provider reported at the last sign-in.
    /// </summary>
    public EmailAddress Email { get; private set; } = EmailAddress.Placeholder();

    /// <summary>
    /// Gets the name the provider reported at the last sign-in, if it reported one.
    /// </summary>
    public DisplayName? DisplayName { get; private set; }

    /// <summary>
    /// Gets when the person first signed in (UTC).
    /// </summary>
    public DateTimeOffset FirstSignInAt { get; private set; }

    /// <summary>
    /// Gets when the person last signed in (UTC). Never earlier than <see cref="FirstSignInAt"/>.
    /// </summary>
    public DateTimeOffset LastSignInAt { get; private set; }

    /// <summary>
    /// Gets the token that detects two simultaneous changes to the same record.
    /// </summary>
    public Guid ConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Creates the record at a person's first sign-in.
    /// </summary>
    /// <param name="identity">How the provider names the person.</param>
    /// <param name="email">The reported e-mail address.</param>
    /// <param name="displayName">The reported name, if any.</param>
    /// <param name="now">The time of the sign-in.</param>
    /// <returns>The new user.</returns>
    public static User Register(ExternalIdentity identity, EmailAddress email, DisplayName? displayName, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(identity);
        ArgumentNullException.ThrowIfNull(email);

        var signedInAt = now.ToUniversalTime();
        return new User
        {
            Identity = identity,
            Email = email,
            DisplayName = displayName,
            FirstSignInAt = signedInAt,
            LastSignInAt = signedInAt,
        };
    }

    /// <summary>
    /// Records a later sign-in, taking the profile the provider reports now.
    /// </summary>
    /// <remarks>
    /// A sign-in that completes late, after a newer one, does not move <see cref="LastSignInAt"/> back.
    /// </remarks>
    /// <param name="email">The reported e-mail address.</param>
    /// <param name="displayName">The reported name; <see langword="null"/> clears the stored one.</param>
    /// <param name="now">The time of the sign-in.</param>
    public void RecordSignIn(EmailAddress email, DisplayName? displayName, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(email);

        Email = email;
        DisplayName = displayName;

        var signedInAt = now.ToUniversalTime();
        if (signedInAt > LastSignInAt)
        {
            LastSignInAt = signedInAt;
        }

        ConcurrencyToken = Guid.CreateVersion7();
    }
}
