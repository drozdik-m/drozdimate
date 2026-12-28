using MartinDrozdik.DDD.Enumerations;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions;

/// <summary>
/// Stores a member of an enumeration as its name.
/// </summary>
/// <remarks>
/// A stored name without a member fails the load, because the check constraint of the column allows only known names.
/// </remarks>
/// <typeparam name="TEnumeration">The enumeration.</typeparam>
internal static class EnumerationConversion<TEnumeration>
    where TEnumeration : StaticEnumeration<TEnumeration>
{
    /// <summary>
    /// The length of the column, <c>NVARCHAR(32)</c>.
    /// </summary>
    public const int MaxLength = 32;

    /// <summary>
    /// Gets the converter for a required member.
    /// </summary>
    public static ValueConverter<TEnumeration, string> Converter { get; } = new(
        enumeration => enumeration.Name.Key,
        key => StaticEnumeration<TEnumeration>.FromName(new EnumerationName(key)).Value);

    /// <summary>
    /// Gets the converter for an optional member, where no member is stored as <c>NULL</c>.
    /// </summary>
    public static ValueConverter<TEnumeration?, string?> ConverterNullable { get; } = new(
        enumeration => enumeration != null ? enumeration.Name.Key : null,
        key => key != null ? StaticEnumeration<TEnumeration>.FromName(new EnumerationName(key)).Value : null);
}
