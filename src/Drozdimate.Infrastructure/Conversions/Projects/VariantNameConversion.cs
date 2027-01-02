using Drozdimate.Domain.Projects.Variants;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="VariantName"/> as its text.
/// </summary>
internal static class VariantNameConversion
{
    /// <summary>
    /// Gets the converter for a required name.
    /// </summary>
    public static ValueConverter<VariantName, string> Converter { get; } = new(
        name => name.Value,
        value => VariantName.CreateOrThrow(value));
}
