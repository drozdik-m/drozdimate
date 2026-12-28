using Drozdimate.Domain.Projects.Risks;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="RiskText"/> as its text.
/// </summary>
internal static class RiskTextConversion
{
    /// <summary>
    /// Gets the converter for a required text.
    /// </summary>
    public static ValueConverter<RiskText, string> Converter { get; } = new(
        text => text.Value,
        value => RiskText.CreateOrThrow(value));
}
