using MartinDrozdik.DDD.Enumerations;

namespace Drozdimate.Domain.Projects.Variants;

/// <summary>
/// The color that tells a module from the others. The browser decides its exact shades.
/// </summary>
/// <param name="name">The name the color is stored under.</param>
public sealed class ModuleColor(EnumerationName name) : StaticEnumeration<ModuleColor>(name)
{
    /// <summary>
    /// The first color a project uses.
    /// </summary>
    public static readonly ModuleColor Violet = new(new EnumerationName("violet"));

    /// <summary>
    /// The second color a project uses.
    /// </summary>
    public static readonly ModuleColor Indigo = new(new EnumerationName("indigo"));

    /// <summary>
    /// The third color a project uses.
    /// </summary>
    public static readonly ModuleColor Blue = new(new EnumerationName("blue"));

    /// <summary>
    /// The fourth color a project uses.
    /// </summary>
    public static readonly ModuleColor Cyan = new(new EnumerationName("cyan"));

    /// <summary>
    /// The fifth color a project uses.
    /// </summary>
    public static readonly ModuleColor Teal = new(new EnumerationName("teal"));

    /// <summary>
    /// The sixth color a project uses.
    /// </summary>
    public static readonly ModuleColor Olive = new(new EnumerationName("olive"));

    /// <summary>
    /// The seventh color a project uses.
    /// </summary>
    public static readonly ModuleColor Orange = new(new EnumerationName("orange"));

    /// <summary>
    /// The eighth color a project uses.
    /// </summary>
    public static readonly ModuleColor Brown = new(new EnumerationName("brown"));

    /// <summary>
    /// The ninth color a project uses.
    /// </summary>
    public static readonly ModuleColor Pink = new(new EnumerationName("pink"));

    /// <summary>
    /// The tenth color a project uses.
    /// </summary>
    public static readonly ModuleColor Gray = new(new EnumerationName("gray"));

    /// <summary>
    /// Gets all colors in the order in which new modules get them.
    /// </summary>
    public static IReadOnlyList<ModuleColor> InOrder { get; } = [Violet, Indigo, Blue, Cyan, Teal, Olive, Orange, Brown, Pink, Gray];
}
