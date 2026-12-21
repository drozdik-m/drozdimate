using Drozdimate.Domain.Users;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Users;

/// <summary>
/// Stores an <see cref="EmailAddress"/> as its normalised text.
/// </summary>
internal static class EmailAddressConversion
{
    /// <summary>
    /// Gets the converter for a required address.
    /// </summary>
    public static ValueConverter<EmailAddress, string> Converter { get; } = new(
        email => email.Value,
        value => EmailAddress.CreateOrThrow(value));
}
