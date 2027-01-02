using Drozdimate.Domain.Projects.Variants;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="ModuleName"/> as its text.
/// </summary>
internal static class ModuleNameConversion
{
    /// <summary>
    /// Gets the converter for a required name.
    /// </summary>
    public static ValueConverter<ModuleName, string> Converter { get; } = new(
        name => name.Value,
        value => ModuleName.CreateOrThrow(value));
}
