using Drozdimate.Domain.Projects.Documents;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="ProjectDocumentOrigin"/> as its text; an empty origin is an empty string.
/// </summary>
internal static class ProjectDocumentOriginConversion
{
    /// <summary>
    /// Gets the converter for a required origin.
    /// </summary>
    public static ValueConverter<ProjectDocumentOrigin, string> Converter { get; } = new(
        origin => origin.Value,
        value => ProjectDocumentOrigin.CreateOrThrow(value));
}
