using Drozdimate.Domain.Projects.Documents;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="ProjectDocumentShortDescription"/> as its text; an empty description is an empty string.
/// </summary>
internal static class ProjectDocumentShortDescriptionConversion
{
    /// <summary>
    /// Gets the converter for a required description.
    /// </summary>
    public static ValueConverter<ProjectDocumentShortDescription, string> Converter { get; } = new(
        description => description.Value,
        value => ProjectDocumentShortDescription.CreateOrThrow(value));
}
