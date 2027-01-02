namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// The variant that an export is about.
/// </summary>
public class ExportVariantModel
{
    /// <summary>
    /// Gets the id of the variant.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets its name.
    /// </summary>
    public required string Name { get; init; } = string.Empty;
}
