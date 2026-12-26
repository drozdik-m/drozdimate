using Drozdimate.Domain.Projects.Estimation;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores an <see cref="ItemCorrelation"/> as a <c>DECIMAL(3, 2)</c>.
/// </summary>
internal static class ItemCorrelationConversion
{
    /// <summary>
    /// Gets the converter for a required correlation.
    /// </summary>
    public static ValueConverter<ItemCorrelation, decimal> Converter { get; } = new(
        correlation => correlation.Value,
        value => ItemCorrelation.CreateOrThrow(value));
}
