using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// Something that may or may not happen during the project and would cost extra effort if it did.
/// </summary>
/// <remarks>
/// Only <see cref="Risks.RiskList"/> creates and changes risks, so it can keep positions without gaps.
/// Content added here later must be added to <see cref="DeletedRisk"/> too, or an undo or a copy would lose it. Unit tests compare them.
/// </remarks>
public class ProjectRisk : IDomainEntity<Guid>
{
    private ProjectRisk()
    {
    }

    /// <inheritdoc />
    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the place in the list, from 1 to the number of risks.
    /// </summary>
    public int Position { get; private set; }

    /// <summary>
    /// Gets the statement.
    /// </summary>
    public RiskText Text { get; private set; } = RiskText.Empty;

    /// <summary>
    /// Gets the background of the statement; may be empty.
    /// </summary>
    public RiskDescription Description { get; private set; } = RiskDescription.Empty;

    /// <summary>
    /// Gets the picked cell of the matrix, or <see langword="null"/> when the risk is not rated.
    /// </summary>
    public RiskRating? Rating { get; private set; }

    /// <summary>
    /// Gets the known impact in man-hours, which replaces the share of the <see cref="Rating"/> in calculations, or <see langword="null"/>.
    /// </summary>
    public RiskImpactMh? ImpactMh { get; private set; }

    /// <summary>
    /// Gets what the team does about the risk, or <see langword="null"/> when nobody decided yet.
    /// </summary>
    public RiskResponse? Response { get; private set; }

    /// <summary>
    /// Gets the details of the response; may be empty, and may exist without a response.
    /// </summary>
    public RiskResponseNote ResponseNote { get; private set; } = RiskResponseNote.Empty;

    /// <summary>
    /// Gets the work item of the same project the risk would hit, or <see langword="null"/>.
    /// </summary>
    public Guid? WorkItemId { get; private set; }

    /// <summary>
    /// Gets the boundary of the same project the risk comes from, or <see langword="null"/>.
    /// </summary>
    public Guid? BoundaryId { get; private set; }

    /// <summary>
    /// Gets the version of the content, regenerated when a member changes anything but the place.
    /// </summary>
    /// <remarks>
    /// A move leaves it alone, and so does a link that disappears or returns with its work item or boundary, so neither refuses another member's edit.
    /// </remarks>
    public Guid ConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the risk's own module, or <see langword="null"/>.
    /// </summary>
    /// <remarks>
    /// While the linked work item has or follows a module, the risk follows it too, and its own has no effect. It applies again when there is nothing to follow.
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
    /// Calculates the extra effort of the risk.
    /// </summary>
    /// <remarks>
    /// A known impact counts as it is. Without one, the impact is the share of the project that belongs to the rating.
    /// </remarks>
    /// <param name="projectEffort">The expected effort of the project in man-hours, or <see langword="null"/> when nothing is estimated.</param>
    /// <returns>The impact and the expected extra effort, each only when it can be calculated.</returns>
    public RiskEffort EffortIn(double? projectEffort)
    {
        var impact = ImpactMh is not null
            ? (double)ImpactMh.Value
            : (double?)Rating?.Impact.ProjectShare * projectEffort;
        return new RiskEffort(impact, (double?)Rating?.Likelihood.Probability * impact);
    }

    /// <summary>
    /// Creates a risk that has only a statement.
    /// </summary>
    /// <param name="position">The place in the list.</param>
    /// <param name="text">The statement.</param>
    /// <returns>The risk.</returns>
    internal static ProjectRisk Create(int position, RiskText text) => new() { Position = position, Text = text };

    /// <summary>
    /// Creates a risk with everything another one has or had.
    /// </summary>
    /// <param name="position">The place in the list.</param>
    /// <param name="content">The content; its links must exist in the project.</param>
    /// <returns>The risk, with an id and a version of its own.</returns>
    internal static ProjectRisk Create(int position, DeletedRisk content) => new()
    {
        Position = position,
        Text = content.Text,
        Description = content.Description,
        Rating = content.Rating,
        ImpactMh = content.ImpactMh,
        Response = content.Response,
        ResponseNote = content.ResponseNote,
        WorkItemId = content.WorkItemId,
        BoundaryId = content.BoundaryId,
        ModuleId = content.ModuleId,
    };

    /// <summary>
    /// Copies the content.
    /// </summary>
    /// <param name="previousRiskIds">The risks before this one, the nearest first.</param>
    /// <returns>What is needed to create the risk again.</returns>
    internal DeletedRisk Copy(IReadOnlyList<Guid> previousRiskIds)
        => new(previousRiskIds, Text, Description, Rating, ImpactMh, Response, ResponseNote, WorkItemId, BoundaryId, ModuleId);

    /// <summary>
    /// Changes the place; the version stays.
    /// </summary>
    /// <param name="position">The new place in the list.</param>
    internal void SetPosition(int position) => Position = position;

    /// <summary>
    /// Replaces the statement and regenerates the version.
    /// </summary>
    /// <param name="text">The new statement.</param>
    internal void ChangeText(RiskText text)
    {
        Text = text;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Replaces the background and regenerates the version.
    /// </summary>
    /// <param name="description">The new background.</param>
    internal void Describe(RiskDescription description)
    {
        Description = description;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Sets or removes the rating and regenerates the version.
    /// </summary>
    /// <param name="rating">The picked cell, or <see langword="null"/> for none.</param>
    internal void Rate(RiskRating? rating)
    {
        Rating = rating;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Sets or removes the known impact and regenerates the version.
    /// </summary>
    /// <param name="impactMh">The impact, or <see langword="null"/> to use the share of the rating.</param>
    internal void SetImpactMh(RiskImpactMh? impactMh)
    {
        ImpactMh = impactMh;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Sets or removes the response and regenerates the version; the note stays.
    /// </summary>
    /// <param name="response">The response, or <see langword="null"/> for none.</param>
    internal void Respond(RiskResponse? response)
    {
        Response = response;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Replaces the note about the response and regenerates the version.
    /// </summary>
    /// <param name="note">The new note.</param>
    internal void NoteResponse(RiskResponseNote note)
    {
        ResponseNote = note;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Sets or removes the linked work item on behalf of a member and regenerates the version.
    /// </summary>
    /// <param name="itemId">A work item of the project, or <see langword="null"/> for none.</param>
    internal void LinkToWorkItem(Guid? itemId)
    {
        WorkItemId = itemId;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Sets or removes the linked boundary on behalf of a member and regenerates the version.
    /// </summary>
    /// <param name="boundaryId">A boundary of the project, or <see langword="null"/> for none.</param>
    internal void LinkToBoundary(Guid? boundaryId)
    {
        BoundaryId = boundaryId;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Removes the link because the work item is being deleted; the version stays.
    /// </summary>
    internal void ForgetWorkItem() => WorkItemId = null;

    /// <summary>
    /// Sets the link again because the work item was restored; the version stays.
    /// </summary>
    /// <param name="itemId">The new id of the work item.</param>
    internal void RememberWorkItem(Guid itemId) => WorkItemId = itemId;

    /// <summary>
    /// Removes the link because the boundary is being deleted; the version stays.
    /// </summary>
    internal void ForgetBoundary() => BoundaryId = null;

    /// <summary>
    /// Sets the link again because the boundary was restored; the version stays.
    /// </summary>
    /// <param name="boundaryId">The new id of the boundary.</param>
    internal void RememberBoundary(Guid boundaryId) => BoundaryId = boundaryId;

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
