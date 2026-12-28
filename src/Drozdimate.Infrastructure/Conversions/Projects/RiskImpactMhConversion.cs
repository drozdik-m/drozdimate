using Drozdimate.Domain.Projects.Risks;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="RiskImpactMh"/> as a <c>DECIMAL(7, 2)</c>.
/// </summary>
internal static class RiskImpactMhConversion
{
    /// <summary>
    /// Gets the converter for an optional impact, where no impact is stored as <c>NULL</c>.
    /// </summary>
    public static ValueConverter<RiskImpactMh?, decimal?> ConverterNullable { get; } = new(
        impact => impact != null ? impact.Value : null,
        value => value != null ? RiskImpactMh.CreateOrThrow(value.Value) : null);
}
