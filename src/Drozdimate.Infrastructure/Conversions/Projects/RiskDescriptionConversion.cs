using Drozdimate.Domain.Projects.Risks;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="RiskDescription"/> as its text; an empty description is an empty string.
/// </summary>
internal static class RiskDescriptionConversion
{
    /// <summary>
    /// Gets the converter for a required description.
    /// </summary>
    public static ValueConverter<RiskDescription, string> Converter { get; } = new(
        description => description.Value,
        value => RiskDescription.CreateOrThrow(value));
}
