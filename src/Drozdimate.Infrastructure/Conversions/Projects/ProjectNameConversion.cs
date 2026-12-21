using Drozdimate.Domain.Projects;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="ProjectName"/> as its text.
/// </summary>
internal static class ProjectNameConversion
{
    /// <summary>
    /// Gets the converter for a required name.
    /// </summary>
    public static ValueConverter<ProjectName, string> Converter { get; } = new(
        name => name.Value,
        value => ProjectName.CreateOrThrow(value));
}
