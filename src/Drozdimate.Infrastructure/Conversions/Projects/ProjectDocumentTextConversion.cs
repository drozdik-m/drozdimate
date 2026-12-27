using Drozdimate.Domain.Projects.Documents;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="ProjectDocumentText"/> as its text; an empty content is an empty string.
/// </summary>
internal static class ProjectDocumentTextConversion
{
    /// <summary>
    /// Gets the converter for a required content.
    /// </summary>
    public static ValueConverter<ProjectDocumentText, string> Converter { get; } = new(
        text => text.Value,
        value => ProjectDocumentText.CreateOrThrow(value));
}
