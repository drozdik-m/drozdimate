using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Boundaries;

/// <summary>
/// One statement about the limits of a project: a constraint, an assumption or an exclusion.
/// </summary>
/// <remarks>
/// Only <see cref="Boundaries.BoundaryList"/> creates and changes boundaries, so it can keep positions without gaps.
/// Content added here later must be added to <see cref="DeletedBoundary"/> and to <see cref="Boundaries.BoundaryList.Duplicate"/> too,
/// or an undo or a copy would lose it. Unit tests compare them.
/// </remarks>
public class ProjectBoundary : IDomainEntity<Guid>
{
    private ProjectBoundary()
    {
    }

    /// <inheritdoc />
    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets what the boundary is; it decides the group people see it in.
    /// </summary>
    public BoundaryType Type { get; private set; } = BoundaryType.Constraint;

    /// <summary>
    /// Gets the place within the type, from 1 to the number of boundaries of the type.
    /// </summary>
    public int Position { get; private set; }

    /// <summary>
    /// Gets the statement.
    /// </summary>
    public BoundaryText Text { get; private set; } = BoundaryText.Empty;

    /// <summary>
    /// Gets the background of the statement; may be empty.
    /// </summary>
    public BoundaryDescription Description { get; private set; } = BoundaryDescription.Empty;

    /// <summary>
    /// Gets the document of the same project the boundary comes from, or <see langword="null"/>.
    /// </summary>
    public Guid? SourceDocumentId { get; private set; }

    /// <summary>
    /// Gets the version of the content, regenerated when a member changes the text, the description or the source.
    /// </summary>
    /// <remarks>
    /// A move and the removal of the source with its document leave it alone, so neither refuses another member's edit.
    /// </remarks>
    public Guid ConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the boundary's own module, or <see langword="null"/>.
    /// </summary>
    /// <remarks>
    /// Boundaries follow no other entry.
    /// </remarks>
    public Guid? ModuleId { get; private set; }

    /// <summary>
    /// Gets the version of the own module, regenerated whenever it is set or removed.
    /// </summary>
    /// <remarks>
    /// It is separate from <see cref="ConcurrencyToken"/>, so an assignment never refuses another member's edit, nor the other way round.
    /// </remarks>
    public Guid ModuleConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Creates a boundary at a place.
    /// </summary>
    /// <param name="type">The type.</param>
    /// <param name="position">The place within the type.</param>
    /// <param name="text">The statement.</param>
    /// <param name="description">The background.</param>
    /// <param name="sourceDocumentId">A document of the project, or <see langword="null"/>.</param>
    /// <param name="moduleId">A module of the project, or <see langword="null"/>.</param>
    /// <returns>The boundary.</returns>
    internal static ProjectBoundary Create(BoundaryType type, int position, BoundaryText text, BoundaryDescription description, Guid? sourceDocumentId, Guid? moduleId) => new()
    {
        Type = type,
        Position = position,
        Text = text,
        Description = description,
        SourceDocumentId = sourceDocumentId,
        ModuleId = moduleId,
    };

    /// <summary>
    /// Replaces the statement and regenerates the version.
    /// </summary>
    /// <param name="text">The new statement.</param>
    internal void ChangeText(BoundaryText text)
    {
        Text = text;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Replaces the background and regenerates the version.
    /// </summary>
    /// <param name="description">The new background.</param>
    internal void Describe(BoundaryDescription description)
    {
        Description = description;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Replaces the source on behalf of a member and regenerates the version.
    /// </summary>
    /// <param name="documentId">A document of the project, or <see langword="null"/> for none.</param>
    internal void SetSource(Guid? documentId)
    {
        SourceDocumentId = documentId;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Removes the source because its document is being deleted; the version stays.
    /// </summary>
    internal void ForgetSource() => SourceDocumentId = null;

    /// <summary>
    /// Moves the boundary to another place; the version stays.
    /// </summary>
    /// <param name="type">The new type.</param>
    /// <param name="position">The new place within the type.</param>
    internal void SetPlace(BoundaryType type, int position)
    {
        Type = type;
        Position = position;
    }

    /// <summary>
    /// Sets or removes the own module and regenerates its version. The module it already has changes nothing.
    /// </summary>
    /// <param name="moduleId">A module of the project, or <see langword="null"/> for none.</param>
    internal void AssignTo(Guid? moduleId)
    {
        if (ModuleId == moduleId)
        {
            return;
        }

        ModuleId = moduleId;
        ModuleConcurrencyToken = Guid.CreateVersion7();
    }
}
