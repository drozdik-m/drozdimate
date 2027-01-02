namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// One variant of a project: a version of it that could be delivered, with everything that has no module and the modules it contains.
/// </summary>
/// <remarks>
/// It holds no calculated number, because an answer about one variant would be out of date after the next estimate.
/// </remarks>
public class ProjectVariantModel
{
    /// <summary>
    /// Gets the variant's id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the place in the list, from 1 to the number of variants.
    /// </summary>
    public required int Position { get; init; }

    /// <summary>
    /// Gets the name, on one line.
    /// </summary>
    public required string Name { get; init; } = string.Empty;

    /// <summary>
    /// Gets the modules it contains, in the order of the modules of the project.
    /// </summary>
    public required IReadOnlyList<Guid> ModuleIds { get; init; } = [];

    /// <summary>
    /// Gets the version of the name. A rename sends it back; the server refuses it with <see cref="ProjectVariantErrorCodes.VariantChanged"/> when someone renamed the variant in between.
    /// A move and a change of the modules leave it alone.
    /// </summary>
    public required Guid Version { get; init; }
}
