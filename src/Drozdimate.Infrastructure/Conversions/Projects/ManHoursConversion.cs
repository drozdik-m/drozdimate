using Drozdimate.Domain.Projects.Estimation;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="ManHours"/> as a <c>DECIMAL(6, 2)</c>.
/// </summary>
internal static class ManHoursConversion
{
    /// <summary>
    /// Gets the converter for a required effort.
    /// </summary>
    public static ValueConverter<ManHours, decimal> Converter { get; } = new(
        effort => effort.Value,
        value => ManHours.CreateOrThrow(value));
}
