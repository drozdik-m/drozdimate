using Drozdimate.Domain.Projects;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="ProjectAreaName"/> as its text.
/// </summary>
internal static class ProjectAreaNameConversion
{
    /// <summary>
    /// Gets the converter for a required name.
    /// </summary>
    public static ValueConverter<ProjectAreaName, string> Converter { get; } = new(
        name => name.Value,
        value => ProjectAreaName.CreateOrThrow(value));
}
