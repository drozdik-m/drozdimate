using Drozdimate.Domain.Projects.Estimation;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="RangeConfidence"/> as a whole-number <c>DECIMAL(3, 0)</c>, the database's type for percentages.
/// </summary>
internal static class RangeConfidenceConversion
{
    /// <summary>
    /// Gets the converter for a required confidence.
    /// </summary>
    public static ValueConverter<RangeConfidence, decimal> Converter { get; } = new(
        confidence => confidence.Value,
        value => RangeConfidence.CreateOrThrow((int)value));
}
