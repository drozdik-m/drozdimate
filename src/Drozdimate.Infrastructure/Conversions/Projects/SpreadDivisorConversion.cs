using Drozdimate.Domain.Projects.Estimation;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="SpreadDivisor"/> as a <c>DECIMAL(2, 1)</c>.
/// </summary>
internal static class SpreadDivisorConversion
{
    /// <summary>
    /// Gets the converter for a required divisor.
    /// </summary>
    public static ValueConverter<SpreadDivisor, decimal> Converter { get; } = new(
        divisor => divisor.Value,
        value => SpreadDivisor.CreateOrThrow(value));
}
