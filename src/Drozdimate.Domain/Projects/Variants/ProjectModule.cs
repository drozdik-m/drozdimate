using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Variants;

/// <summary>
/// A part of a project that the client could say yes or no to, such as online payments.
/// </summary>
/// <remarks>
/// Work items, risks and boundaries refer to it by its id.
/// Only <see cref="VariantPlan"/> creates and changes modules, so it can keep names unique and positions without gaps.
/// </remarks>
public class ProjectModule : IDomainEntity<Guid>
{
    private ProjectModule()
    {
    }

    /// <inheritdoc />
    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the place in the list, from 1 to the number of modules.
    /// </summary>
    public int Position { get; private set; }

    /// <summary>
    /// Gets the name, unique among the modules of the project.
    /// </summary>
    public ModuleName Name { get; private set; } = ModuleName.Empty;

    /// <summary>
    /// Gets the color; other modules may have the same one.
    /// </summary>
    public ModuleColor Color { get; private set; } = ModuleColor.Violet;

    /// <summary>
    /// Gets what the module contains; may be empty.
    /// </summary>
    public ModuleDescription Description { get; private set; } = ModuleDescription.Empty;

    /// <summary>
    /// Gets the version of the content, regenerated when the name, the description or the color changes.
    /// </summary>
    /// <remarks>
    /// A move leaves it alone, so it never refuses another member's edit.
    /// </remarks>
    public Guid ConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Creates a module without a description.
    /// </summary>
    /// <param name="position">The place in the list.</param>
    /// <param name="name">The name.</param>
    /// <param name="color">The color.</param>
    /// <returns>The module.</returns>
    internal static ProjectModule Create(int position, ModuleName name, ModuleColor color) => new() { Position = position, Name = name, Color = color };

    /// <summary>
    /// Replaces the name and regenerates the version.
    /// </summary>
    /// <param name="name">The new name.</param>
    internal void Rename(ModuleName name)
    {
        Name = name;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Replaces the description and regenerates the version.
    /// </summary>
    /// <param name="description">The new description.</param>
    internal void Describe(ModuleDescription description)
    {
        Description = description;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Replaces the color and regenerates the version.
    /// </summary>
    /// <param name="color">The new color.</param>
    internal void Recolor(ModuleColor color)
    {
        Color = color;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Changes the place; the version stays.
    /// </summary>
    /// <param name="position">The new place in the list.</param>
    internal void SetPosition(int position) => Position = position;
}
