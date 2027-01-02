namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// A module that the variant does not contain. The client can read it as an exclusion.
/// </summary>
public class LeftOutModuleModel
{
    /// <summary>
    /// Gets the name of the module.
    /// </summary>
    public required string Name { get; init; } = string.Empty;

    /// <summary>
    /// Gets its description; empty when nobody has written one.
    /// </summary>
    public required string Description { get; init; } = string.Empty;
}
