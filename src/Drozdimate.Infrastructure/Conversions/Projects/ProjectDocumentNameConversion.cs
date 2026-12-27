using Drozdimate.Domain.Projects.Documents;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="ProjectDocumentName"/> as its text.
/// </summary>
internal static class ProjectDocumentNameConversion
{
    /// <summary>
    /// Gets the converter for a required name.
    /// </summary>
    public static ValueConverter<ProjectDocumentName, string> Converter { get; } = new(
        name => name.Value,
        value => ProjectDocumentName.CreateOrThrow(value));
}
