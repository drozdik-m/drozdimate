namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// One module of a project: a piece of it that a client could say yes or no to.
/// </summary>
/// <remarks>
/// It holds no calculated number, because an answer about one module would be out of date after the next estimate.
/// </remarks>
public class ProjectModuleModel
{
    /// <summary>
    /// Gets the module's id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the place in the list, from 1 to the number of modules.
    /// </summary>
    public required int Position { get; init; }

    /// <summary>
    /// Gets the name, on one line.
    /// </summary>
    public required string Name { get; init; } = string.Empty;

    /// <summary>
    /// Gets the color.
    /// </summary>
    public required ModuleColorModel Color { get; init; }

    /// <summary>
    /// Gets the description, exactly as saved; empty when there is none. An export uses it as an exclusion when the variant leaves the module out.
    /// </summary>
    public required string Description { get; init; } = string.Empty;

    /// <summary>
    /// Gets the version of the name, the description and the color. Changes of any of them send it back; the server refuses them with
    /// <see cref="ProjectVariantErrorCodes.ModuleChanged"/> when someone changed the module in between. A move does not change it.
    /// </summary>
    public required Guid Version { get; init; }
}
