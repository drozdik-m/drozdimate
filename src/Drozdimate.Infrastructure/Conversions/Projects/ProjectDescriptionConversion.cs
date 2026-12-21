using Drozdimate.Domain.Projects;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="ProjectDescription"/> as its text; no description is the empty string, never <c>NULL</c>.
/// </summary>
internal static class ProjectDescriptionConversion
{
    /// <summary>
    /// Gets the converter for a required description.
    /// </summary>
    public static ValueConverter<ProjectDescription, string> Converter { get; } = new(
        description => description.Value,
        value => ProjectDescription.CreateOrThrow(value));
}
