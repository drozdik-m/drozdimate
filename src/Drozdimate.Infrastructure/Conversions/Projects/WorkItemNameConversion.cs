using Drozdimate.Domain.Projects.WorkItems;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="WorkItemName"/> as its text.
/// </summary>
internal static class WorkItemNameConversion
{
    /// <summary>
    /// Gets the converter for a required name.
    /// </summary>
    public static ValueConverter<WorkItemName, string> Converter { get; } = new(
        name => name.Value,
        value => WorkItemName.CreateOrThrow(value));
}
