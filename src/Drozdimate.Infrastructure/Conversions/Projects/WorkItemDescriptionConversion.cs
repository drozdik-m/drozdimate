using Drozdimate.Domain.Projects.WorkItems;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Drozdimate.Infrastructure.Conversions.Projects;

/// <summary>
/// Stores a <see cref="WorkItemDescription"/> as its text; an empty description is an empty string.
/// </summary>
internal static class WorkItemDescriptionConversion
{
    /// <summary>
    /// Gets the converter for a required description.
    /// </summary>
    public static ValueConverter<WorkItemDescription, string> Converter { get; } = new(
        description => description.Value,
        value => WorkItemDescription.CreateOrThrow(value));
}
