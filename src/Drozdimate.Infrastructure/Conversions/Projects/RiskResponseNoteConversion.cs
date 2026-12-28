using Drozdimate.Domain.Projects.Risks;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="RiskResponseNote"/> as its text; an empty note is an empty string.
/// </summary>
internal static class RiskResponseNoteConversion
{
    /// <summary>
    /// Gets the converter for a required note.
    /// </summary>
    public static ValueConverter<RiskResponseNote, string> Converter { get; } = new(
        note => note.Value,
        value => RiskResponseNote.CreateOrThrow(value));
}
