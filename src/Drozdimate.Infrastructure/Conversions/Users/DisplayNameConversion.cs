using Drozdimate.Domain.Users;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Users;

/// <summary>
/// Stores a <see cref="DisplayName"/> as its text.
/// </summary>
internal static class DisplayNameConversion
{
    /// <summary>
    /// Gets the converter for a required name.
    /// </summary>
    public static ValueConverter<DisplayName, string> Converter { get; } = new(
        name => name.Value,
        value => DisplayName.CreateOrThrow(value));

    /// <summary>
    /// Gets the converter for an optional name, where no name is stored as <c>NULL</c>.
    /// </summary>
    public static ValueConverter<DisplayName?, string?> ConverterNullable { get; } = new(
        name => name != null ? name.Value : null,
        value => DisplayName.CreateOptional(value));
}
