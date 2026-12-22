using Drozdimate.Domain.Projects;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="WorkloadShare"/> as a whole-number <c>DECIMAL(3, 0)</c>, the database's type for percentages.
/// </summary>
internal static class WorkloadShareConversion
{
    /// <summary>
    /// Gets the converter for a required share.
    /// </summary>
    public static ValueConverter<WorkloadShare, decimal> Converter { get; } = new(
        share => share.Value,
        value => WorkloadShare.CreateOrThrow((int)value));
}
