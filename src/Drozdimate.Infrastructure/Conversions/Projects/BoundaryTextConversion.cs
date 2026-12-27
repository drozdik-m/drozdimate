using Drozdimate.Domain.Projects.Boundaries;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="BoundaryText"/> as its text.
/// </summary>
internal static class BoundaryTextConversion
{
    /// <summary>
    /// Gets the converter for a required text.
    /// </summary>
    public static ValueConverter<BoundaryText, string> Converter { get; } = new(
        text => text.Value,
        value => BoundaryText.CreateOrThrow(value));
}
