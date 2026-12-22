using Drozdimate.Domain.Projects;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="ProjectAreaDescription"/> as its text; an empty description is an empty string.
/// </summary>
internal static class ProjectAreaDescriptionConversion
{
    /// <summary>
    /// Gets the converter for a required description.
    /// </summary>
    public static ValueConverter<ProjectAreaDescription, string> Converter { get; } = new(
        description => description.Value,
        value => ProjectAreaDescription.CreateOrThrow(value));
}
