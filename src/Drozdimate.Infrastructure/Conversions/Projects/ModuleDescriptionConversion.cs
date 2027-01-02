using Drozdimate.Domain.Projects.Variants;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="ModuleDescription"/> as its text; an empty description is an empty string.
/// </summary>
internal static class ModuleDescriptionConversion
{
    /// <summary>
    /// Gets the converter for a required description.
    /// </summary>
    public static ValueConverter<ModuleDescription, string> Converter { get; } = new(
        description => description.Value,
        value => ModuleDescription.CreateOrThrow(value));
}
