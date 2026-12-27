using Drozdimate.Domain.Projects.Boundaries;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="BoundaryDescription"/> as its text; an empty description is an empty string.
/// </summary>
internal static class BoundaryDescriptionConversion
{
    /// <summary>
    /// Gets the converter for a required description.
    /// </summary>
    public static ValueConverter<BoundaryDescription, string> Converter { get; } = new(
        description => description.Value,
        value => BoundaryDescription.CreateOrThrow(value));
}
