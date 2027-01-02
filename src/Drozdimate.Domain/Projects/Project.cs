using System.Globalization;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Summary;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Projects.WorkItems;
using MartinDrozdik.DDD.Errors;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Extensions;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects;

/// <summary>
/// A named piece of work, split into ordered areas, described by ordered documents and shared by its members.
/// </summary>
/// <remarks>
/// A project always has at least one member and never the same user twice.
/// Every change of the name or members regenerates <see cref="ConcurrencyToken"/>. An edit names the token it started from, so a member editing an old version gets an error instead of overwriting another member's save.
/// Areas have their own versions: <see cref="AreasConcurrencyToken"/> for the list and <see cref="ProjectArea.ConcurrencyToken"/> for each area.
/// Area changes leave <see cref="ConcurrencyToken"/> alone, so they never conflict with an edit of the name.
/// Documents work the same way, with <see cref="DocumentsConcurrencyToken"/> for the list and <see cref="ProjectDocument.ConcurrencyToken"/> for the texts of each document. They are loaded only when needed.
/// The <see cref="EstimationSettings"/> and the <see cref="Warranty"/> have one each for the same reason: <see cref="EstimationConcurrencyToken"/> and <see cref="WarrantyConcurrencyToken"/>.
/// The work items are in the <see cref="WorkBreakdown"/>, which has its own versions too and is loaded only when needed.
/// So are the constraints, assumptions and exclusions in the <see cref="BoundaryList"/>, the risks in the <see cref="RiskList"/>, and the modules and variants in the <see cref="VariantPlan"/>.
/// </remarks>
public class Project : IAggregateRoot<Guid>
{
    /// <summary>
    /// The code of an edit based on an older version of the project.
    /// </summary>
    public const string ChangedErrorCode = "ProjectChanged";

    /// <summary>
    /// The code of adding a user who already is a member.
    /// </summary>
    public const string MemberAlreadyAddedErrorCode = "ProjectMemberAlreadyAdded";

    /// <summary>
    /// The most areas a project can have.
    /// </summary>
    public const int MaxAreas = 20;

    /// <summary>
    /// The code of a change to an area based on an older version of that area.
    /// </summary>
    public const string AreaChangedErrorCode = "ProjectAreaChanged";

    /// <summary>
    /// The code of a move based on an older version of the area list.
    /// </summary>
    public const string AreasChangedErrorCode = "ProjectAreasChanged";

    /// <summary>
    /// The code of setting up areas on a project that already has some.
    /// </summary>
    public const string AreasNotEmptyErrorCode = "ProjectAreasNotEmpty";

    /// <summary>
    /// The code of setting up areas from an empty list.
    /// </summary>
    public const string AreasRequiredErrorCode = "ProjectAreasRequired";

    /// <summary>
    /// The code of an area beyond <see cref="MaxAreas"/>.
    /// </summary>
    public const string AreaLimitReachedErrorCode = "ProjectAreaLimitReached";

    /// <summary>
    /// The code of an area name that another area of the project already uses.
    /// </summary>
    public const string AreaNameTakenErrorCode = "ProjectAreaNameTaken";

    /// <summary>
    /// The code of a move to a position outside 1 to the number of areas.
    /// </summary>
    public const string AreaPositionOutOfRangeErrorCode = "ProjectAreaPositionOutOfRange";

    /// <summary>
    /// The code of deleting an area that holds more work items than the person agreed to delete.
    /// </summary>
    public const string AreaWorkItemsChangedErrorCode = "ProjectAreaWorkItemsChanged";

    /// <summary>
    /// The code of a change to the estimation settings based on an older version of them.
    /// </summary>
    public const string EstimationSettingsChangedErrorCode = "EstimationSettingsChanged";

    /// <summary>
    /// The code of a change to the warranty based on an older version of it.
    /// </summary>
    public const string WarrantyChangedErrorCode = "ProjectWarrantyChanged";

    /// <summary>
    /// The most documents a project can have, current and outdated ones together.
    /// </summary>
    public const int MaxDocuments = 50;

    /// <summary>
    /// The code of a document beyond <see cref="MaxDocuments"/>.
    /// </summary>
    public const string DocumentLimitReachedErrorCode = "ProjectDocumentLimitReached";

    /// <summary>
    /// The code of a document name that another document of the project already uses.
    /// </summary>
    public const string DocumentNameTakenErrorCode = "ProjectDocumentNameTaken";

    /// <summary>
    /// The code of a save or removal based on older texts of the document.
    /// </summary>
    public const string DocumentChangedErrorCode = "ProjectDocumentChanged";

    /// <summary>
    /// The code of a move based on an older version of the document list.
    /// </summary>
    public const string DocumentsChangedErrorCode = "ProjectDocumentsChanged";

    /// <summary>
    /// The code of a move to a position outside 1 to the number of documents.
    /// </summary>
    public const string DocumentPositionOutOfRangeErrorCode = "ProjectDocumentPositionOutOfRange";

    private readonly List<ProjectMember> _members = [];

    private readonly List<ProjectArea> _areas = [];

    // Null until EF Core loads the documents; a new project starts with an empty list
    private List<ProjectDocument>? _documents;

    private Project()
    {
    }

    /// <inheritdoc />
    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the project's name.
    /// </summary>
    public ProjectName Name { get; private set; } = ProjectName.Empty;

    /// <summary>
    /// Gets the users who may open, edit and delete the project. Never empty.
    /// </summary>
    public IReadOnlyList<ProjectMember> Members => _members;

    /// <summary>
    /// Gets the version of the project's content, regenerated on every change.
    /// </summary>
    public Guid ConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the project's areas in their order. Empty for a new project, never more than <see cref="MaxAreas"/>.
    /// </summary>
    /// <remarks>
    /// Positions run from 1 to the number of areas without gaps. The areas are sorted here because the database returns them in no particular order.
    /// </remarks>
    public IEnumerable<ProjectArea> Areas => _areas.OrderBy(e => e.Position);

    /// <summary>
    /// Gets the version of the area list, regenerated by every change of an area: set-up, add, update, remove and move.
    /// </summary>
    public Guid AreasConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the sum of the areas' shares, in percent; 0 without areas.
    /// </summary>
    public int AreaShareTotal => _areas.Sum(e => e.TargetWorkloadShare.Value);

    /// <summary>
    /// Gets a value indicating whether the project has areas and their shares total exactly 100 %.
    /// </summary>
    /// <remarks>
    /// Saving an area never depends on it, so people can rebalance shares one area at a time. Estimate calculators require it.
    /// </remarks>
    public bool HasCompleteAreaShares => _areas.Count > 0 && AreaShareTotal == WorkloadShare.MaxPercent;

    /// <summary>
    /// Gets the numbers that decide how wide the project's ranges are.
    /// </summary>
    public EstimationSettings EstimationSettings { get; private set; } = EstimationSettings.Default;

    /// <summary>
    /// Gets the version of the estimation settings, regenerated when they change.
    /// </summary>
    public Guid EstimationConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the extra effort for fixing defects free of charge after delivery.
    /// </summary>
    /// <remarks>
    /// It changes no estimate, total or reserve. <see cref="CalculateSummary"/> adds it on top of the estimate.
    /// </remarks>
    public Warranty Warranty { get; private set; } = Warranty.Default;

    /// <summary>
    /// Gets the version of the warranty, regenerated when it changes.
    /// </summary>
    public Guid WarrantyConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the project's work items, as one tree per area; <see langword="null"/> when they were not loaded.
    /// </summary>
    /// <remarks>
    /// There can be many items, so a change of the name or of an area does not load them.
    /// The methods that need them throw <see cref="InvalidOperationException"/> when they are missing, because a breakdown that only looks empty would pass every limit check.
    /// </remarks>
    public WorkBreakdown? WorkBreakdown { get; private set; }

    /// <summary>
    /// Gets the project's constraints, assumptions and exclusions; <see langword="null"/> when they were not loaded.
    /// </summary>
    /// <remarks>
    /// The methods that need them throw <see cref="InvalidOperationException"/> when they are missing, because a list that only looks empty would pass the limit.
    /// </remarks>
    public BoundaryList? BoundaryList { get; private set; }

    /// <summary>
    /// Gets what may happen during the project and would cost extra effort; <see langword="null"/> when it was not loaded.
    /// </summary>
    /// <remarks>
    /// Risks never change an estimate or a total.
    /// The methods that need them throw <see cref="InvalidOperationException"/> when they are missing, because a list that only looks empty would pass the limit and keep links to deleted entries.
    /// </remarks>
    public RiskList? RiskList { get; private set; }

    /// <summary>
    /// Gets the project's modules and the variants composed of them; <see langword="null"/> when they were not loaded.
    /// </summary>
    /// <remarks>
    /// Work items, risks and boundaries hold the id of their own module.
    /// The methods that need the plan throw <see cref="InvalidOperationException"/> when it is missing, because a plan that only looks empty would take every module for a deleted one.
    /// </remarks>
    public VariantPlan? VariantPlan { get; private set; }

    /// <summary>
    /// Gets the project's documents in their order, never more than <see cref="MaxDocuments"/>; <see langword="null"/> when they were not loaded.
    /// </summary>
    /// <remarks>
    /// Positions run from 1 to the number of documents without gaps.
    /// The methods that need the documents throw <see cref="InvalidOperationException"/> when they are missing, because a list that only looks empty would pass the limit and the check of names.
    /// </remarks>
    public IEnumerable<ProjectDocument>? Documents => _documents?.OrderBy(e => e.Position);

    /// <summary>
    /// Gets the version of the document list, regenerated when a document is added, moved or removed.
    /// </summary>
    /// <remarks>
    /// Saved texts and marks leave it alone, so they never refuse a move.
    /// </remarks>
    public Guid DocumentsConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    private WorkBreakdown LoadedWorkBreakdown
        => WorkBreakdown ?? throw new InvalidOperationException("The project was loaded without its work breakdown.");

    private BoundaryList LoadedBoundaryList
        => BoundaryList ?? throw new InvalidOperationException("The project was loaded without its boundaries.");

    private RiskList LoadedRiskList
        => RiskList ?? throw new InvalidOperationException("The project was loaded without its risks.");

    private VariantPlan LoadedVariantPlan
        => VariantPlan ?? throw new InvalidOperationException("The project was loaded without its modules and variants.");

    private List<ProjectDocument> LoadedDocuments
        => _documents ?? throw new InvalidOperationException("The project was loaded without its documents.");

    /// <summary>
    /// Creates a project without areas, documents, boundaries, risks, modules and variants whose only member is its creator.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <param name="creatorUserId">The user record of the person creating the project.</param>
    /// <returns>The new project.</returns>
    public static Project Create(ProjectName name, Guid creatorUserId)
    {
        ArgumentNullException.ThrowIfNull(name);
        if (creatorUserId == Guid.Empty)
        {
            throw new ArgumentException("A project needs a creator.", nameof(creatorUserId));
        }

        var project = new Project
        {
            Name = name,
            WorkBreakdown = WorkBreakdown.Create(),
            BoundaryList = BoundaryList.Create(),
            RiskList = RiskList.Create(),
            VariantPlan = VariantPlan.Create(),
            _documents = [],
        };
        project._members.Add(ProjectMember.Create(creatorUserId));
        return project;
    }

    /// <summary>
    /// The error for a save based on an older version of the project.
    /// </summary>
    /// <returns>The exception, with code <see cref="ChangedErrorCode"/>; the web layer answers it with 409 Conflict.</returns>
    public static BusinessConflictException ChangedException()
        => new ErrorBuilder()
            .WithCode(ChangedErrorCode)
            .WithMessage("Someone changed the project since it was loaded.")
            .BuildConflictException();

    /// <summary>
    /// The error for a move based on an older version of the area list.
    /// </summary>
    /// <returns>The exception, with code <see cref="AreasChangedErrorCode"/>; the web layer answers it with 409 Conflict.</returns>
    public static BusinessConflictException AreasChangedException()
        => new ErrorBuilder()
            .WithCode(AreasChangedErrorCode)
            .WithMessage("Someone changed the areas of the project since they were loaded.")
            .BuildConflictException();

    /// <summary>
    /// The error for an area name that only the database takes for the one of another area, such as "Strasse" and "Straße".
    /// </summary>
    /// <param name="cause">The database's exception.</param>
    /// <returns>The exception, with code <see cref="AreaNameTakenErrorCode"/>; the web layer answers it with 400 Bad Request.</returns>
    public static BusinessRuleValidationException AreaNameTakenException(Exception cause)
    {
        const string message = "Another area of this project already has this name.";
        return new ErrorBuilder()
            .WithCode(AreaNameTakenErrorCode)
            .WithMessage(message)
            .WithDetail(nameof(ProjectArea.Name), message)
            .WithCause(cause)
            .BuildValidationException();
    }

    /// <summary>
    /// The error for a save based on an older version of the estimation settings.
    /// </summary>
    /// <returns>The exception, with code <see cref="EstimationSettingsChangedErrorCode"/>; the web layer answers it with 409 Conflict.</returns>
    public static BusinessConflictException EstimationSettingsChangedException()
        => new ErrorBuilder()
            .WithCode(EstimationSettingsChangedErrorCode)
            .WithMessage("Someone changed the estimation settings since they were loaded.")
            .BuildConflictException();

    /// <summary>
    /// The error for a save based on an older version of the warranty.
    /// </summary>
    /// <returns>The exception, with code <see cref="WarrantyChangedErrorCode"/>; the web layer answers it with 409 Conflict.</returns>
    public static BusinessConflictException WarrantyChangedException()
        => new ErrorBuilder()
            .WithCode(WarrantyChangedErrorCode)
            .WithMessage("Someone changed the warranty since it was loaded.")
            .BuildConflictException();

    /// <summary>
    /// The error for a move based on an older version of the document list.
    /// </summary>
    /// <returns>The exception, with code <see cref="DocumentsChangedErrorCode"/>; the web layer answers it with 409 Conflict.</returns>
    public static BusinessConflictException DocumentsChangedException()
        => new ErrorBuilder()
            .WithCode(DocumentsChangedErrorCode)
            .WithMessage("Someone changed the list of documents since it was loaded.")
            .BuildConflictException();

    /// <summary>
    /// The error for a document name that another document of the project already uses.
    /// </summary>
    /// <remarks>
    /// The domain throws it. The business layer throws it too when only the database takes two names for equal, such as "Strasse" and "Straße".
    /// </remarks>
    /// <param name="cause">The database's exception, when the database refused the name.</param>
    /// <returns>The exception, with code <see cref="DocumentNameTakenErrorCode"/> and a detail for the name.</returns>
    public static BusinessRuleValidationException DocumentNameTakenException(Exception? cause = null)
    {
        const string message = "Another document of this project already has this name.";
        var builder = new ErrorBuilder()
            .WithCode(DocumentNameTakenErrorCode)
            .WithMessage(message)
            .WithDetail(nameof(ProjectDocument.Name), message);
        if (cause is not null)
        {
            builder.WithCause(cause);
        }

        return builder.BuildValidationException();
    }

    /// <summary>
    /// Renames the project.
    /// </summary>
    /// <param name="name">The new name.</param>
    /// <param name="expectedVersion">The <see cref="ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <exception cref="BusinessConflictException">The project changed since that version: code <see cref="ChangedErrorCode"/>.</exception>
    public void Rename(ProjectName name, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(name);
        EnsureVersion(expectedVersion);

        Name = name;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Replaces the estimation settings. Every range of the project follows; estimates and expected efforts stay as they are.
    /// </summary>
    /// <param name="settings">The new settings.</param>
    /// <param name="expectedVersion">The <see cref="EstimationConcurrencyToken"/> the person saw when they started editing.</param>
    /// <exception cref="BusinessConflictException">The settings changed since that version: code <see cref="EstimationSettingsChangedErrorCode"/>.</exception>
    public void UpdateEstimationSettings(EstimationSettings settings, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(settings);
        if (expectedVersion != EstimationConcurrencyToken)
        {
            throw EstimationSettingsChangedException();
        }

        EstimationSettings = settings;
        EstimationConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Changes the warranty. Estimates, totals and the risk reserve stay as they are.
    /// </summary>
    /// <param name="warranty">The new warranty.</param>
    /// <param name="expectedVersion">The <see cref="WarrantyConcurrencyToken"/> the person saw when they started editing.</param>
    /// <exception cref="BusinessConflictException">The warranty changed since that version: code <see cref="WarrantyChangedErrorCode"/>.</exception>
    public void ChangeWarranty(Warranty warranty, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(warranty);
        if (expectedVersion != WarrantyConcurrencyToken)
        {
            throw WarrantyChangedException();
        }

        Warranty = warranty;
        WarrantyConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Makes a user a member of the project.
    /// </summary>
    /// <remarks>
    /// No endpoint calls it yet: member management is a later feature. Tests use it to build shared projects.
    /// </remarks>
    /// <param name="userId">The user record to add.</param>
    /// <exception cref="BusinessRuleValidationException">The user already is a member: code <see cref="MemberAlreadyAddedErrorCode"/>.</exception>
    public void AddMember(Guid userId)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("A member needs a user.", nameof(userId));
        }

        if (IsMember(userId))
        {
            throw new ErrorBuilder()
                .WithCode(MemberAlreadyAddedErrorCode)
                .WithMessage("The user already is a member of the project.")
                .BuildValidationException();
        }

        _members.Add(ProjectMember.Create(userId));
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Tells whether a user is a member of the project.
    /// </summary>
    /// <param name="userId">The user record.</param>
    /// <returns><see langword="true"/> when the user is a member.</returns>
    public bool IsMember(Guid userId) => _members.Exists(e => e.UserId == userId);

    /// <summary>
    /// Gives a project without areas its first areas, in the given order, all at once.
    /// </summary>
    /// <remarks>
    /// Every definition is checked before any area is added, so either all areas are added or none.
    /// Templates use it; it takes no version because "no areas yet" is checked on the current data.
    /// </remarks>
    /// <param name="definitions">The areas, in their order.</param>
    /// <exception cref="BusinessConflictException">The project already has areas: code <see cref="AreasNotEmptyErrorCode"/>.</exception>
    /// <exception cref="BusinessRuleValidationException">
    /// The list is empty (<see cref="AreasRequiredErrorCode"/>), longer than <see cref="MaxAreas"/> (<see cref="AreaLimitReachedErrorCode"/>),
    /// or two definitions share a name (<see cref="AreaNameTakenErrorCode"/> under <c>Areas[i].Name</c>).
    /// </exception>
    public void SetUpAreas(IReadOnlyList<ProjectAreaDefinition> definitions)
    {
        ArgumentNullException.ThrowIfNull(definitions);

        if (_areas.Count > 0)
        {
            throw new ErrorBuilder()
                .WithCode(AreasNotEmptyErrorCode)
                .WithMessage("The project already has areas.")
                .BuildConflictException();
        }

        if (definitions.Count == 0)
        {
            throw new ErrorBuilder()
                .WithCode(AreasRequiredErrorCode)
                .WithMessage("Set up at least one area.")
                .BuildValidationException();
        }

        if (definitions.Count > MaxAreas)
        {
            throw LimitReachedException();
        }

        for (var i = 0; i < definitions.Count; i++)
        {
            ArgumentNullException.ThrowIfNull(definitions[i]);
            for (var j = 0; j < i; j++)
            {
                if (IsSameName(definitions[i].Name.Value, definitions[j].Name.Value))
                {
                    throw NameTakenException(definitions[i].Name, $"Areas[{i}].{nameof(ProjectArea.Name)}");
                }
            }
        }

        for (var i = 0; i < definitions.Count; i++)
        {
            _areas.Add(ProjectArea.Create(definitions[i], i + 1));
        }

        AreasConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Adds an area at the end of the order.
    /// </summary>
    /// <param name="definition">The area's content.</param>
    /// <returns>The new area.</returns>
    /// <exception cref="BusinessRuleValidationException">
    /// The project has <see cref="MaxAreas"/> areas (<see cref="AreaLimitReachedErrorCode"/>), or another area has the name (<see cref="AreaNameTakenErrorCode"/>).
    /// </exception>
    public ProjectArea AddArea(ProjectAreaDefinition definition)
    {
        ArgumentNullException.ThrowIfNull(definition);

        if (_areas.Count >= MaxAreas)
        {
            throw LimitReachedException();
        }

        EnsureAreaNameFree(definition.Name, exceptAreaId: null);

        var area = ProjectArea.Create(definition, _areas.Count + 1);
        _areas.Add(area);
        AreasConcurrencyToken = Guid.CreateVersion7();
        return area;
    }

    /// <summary>
    /// Replaces the name, description and share of an area.
    /// </summary>
    /// <param name="areaId">The area.</param>
    /// <param name="definition">The new content.</param>
    /// <param name="expectedVersion">The area's <see cref="ProjectArea.ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <exception cref="BusinessNotFoundException">The project has no such area.</exception>
    /// <exception cref="BusinessConflictException">The area changed since that version: code <see cref="AreaChangedErrorCode"/>.</exception>
    /// <exception cref="BusinessRuleValidationException">Another area has the name: code <see cref="AreaNameTakenErrorCode"/>.</exception>
    public void UpdateArea(Guid areaId, ProjectAreaDefinition definition, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(definition);

        var area = FindArea(areaId);
        EnsureAreaVersion(area, expectedVersion);

        // The area itself is skipped, so a change of letter case of its own name is allowed
        EnsureAreaNameFree(definition.Name, exceptAreaId: area.Id);

        area.Update(definition);
        AreasConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Removes an area with its work items; the areas after it move up by one, and risks lose their links to these items.
    /// </summary>
    /// <param name="areaId">The area.</param>
    /// <param name="expectedVersion">The area's <see cref="ProjectArea.ConcurrencyToken"/> the person saw.</param>
    /// <param name="expectedWorkItemCount">How many work items the person agreed to delete with the area. Fewer than that is fine.</param>
    /// <exception cref="BusinessNotFoundException">The project has no such area.</exception>
    /// <exception cref="BusinessConflictException">
    /// The area changed since that version (<see cref="AreaChangedErrorCode"/>), or it holds more work items than expected (<see cref="AreaWorkItemsChangedErrorCode"/>).
    /// </exception>
    public void RemoveArea(Guid areaId, Guid expectedVersion, int expectedWorkItemCount)
    {
        var workBreakdown = LoadedWorkBreakdown;
        var riskList = LoadedRiskList;
        var area = FindArea(areaId);
        EnsureAreaVersion(area, expectedVersion);

        var workItemCount = workBreakdown.CountInArea(areaId);
        if (workItemCount > expectedWorkItemCount)
        {
            throw new ErrorBuilder()
                .WithCode(AreaWorkItemsChangedErrorCode)
                .WithMessage(string.Create(CultureInfo.InvariantCulture, $"The area now has {workItemCount:N0} work items."))
                .BuildConflictException();
        }

        riskList.ForgetWorkItems(workBreakdown.Items.Where(e => e.AreaId == areaId).Select(e => e.Id).ToHashSet());
        workBreakdown.RemoveArea(areaId);
        _areas.Remove(area);
        foreach (var later in _areas.Where(e => e.Position > area.Position))
        {
            later.SetPosition(later.Position - 1);
        }

        AreasConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Moves an area to another position; the areas in between shift by one to close the gap.
    /// </summary>
    /// <remarks>
    /// A move to the area's current position changes nothing, not even the list version.
    /// The areas' own versions never change on a move.
    /// </remarks>
    /// <param name="areaId">The area.</param>
    /// <param name="position">The new position, from 1 to the number of areas.</param>
    /// <param name="expectedAreasVersion">The <see cref="AreasConcurrencyToken"/> of the list the person reordered.</param>
    /// <exception cref="BusinessConflictException">The list changed since that version: code <see cref="AreasChangedErrorCode"/>.</exception>
    /// <exception cref="BusinessNotFoundException">The project has no such area.</exception>
    /// <exception cref="BusinessRuleValidationException">The position is outside the list: code <see cref="AreaPositionOutOfRangeErrorCode"/>.</exception>
    public void MoveArea(Guid areaId, int position, Guid expectedAreasVersion)
    {
        if (expectedAreasVersion != AreasConcurrencyToken)
        {
            throw AreasChangedException();
        }

        var area = FindArea(areaId);
        if (position < 1 || position > _areas.Count)
        {
            var message = $"An area can move to a position from 1 to {_areas.Count}.";
            throw new ErrorBuilder()
                .WithCode(AreaPositionOutOfRangeErrorCode)
                .WithMessage(message)
                .WithDetail(nameof(ProjectArea.Position), message)
                .BuildValidationException();
        }

        var from = area.Position;
        if (position == from)
        {
            return;
        }

        if (position < from)
        {
            // Moving up: the areas from the target to just above the old place move down by one
            foreach (var other in _areas.Where(e => e.Position >= position && e.Position < from))
            {
                other.SetPosition(other.Position + 1);
            }
        }
        else
        {
            // Moving down: the areas from just below the old place to the target move up by one
            foreach (var other in _areas.Where(e => e.Position > from && e.Position <= position))
            {
                other.SetPosition(other.Position - 1);
            }
        }

        area.SetPosition(position);
        AreasConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Adds a current document at the end of the order.
    /// </summary>
    /// <param name="definition">The document's texts.</param>
    /// <param name="userId">The user record of the member who adds it.</param>
    /// <param name="now">The current time.</param>
    /// <returns>The new document.</returns>
    /// <exception cref="BusinessRuleValidationException">
    /// The project has <see cref="MaxDocuments"/> documents (<see cref="DocumentLimitReachedErrorCode"/>), or another document has the name (<see cref="DocumentNameTakenErrorCode"/>).
    /// </exception>
    public ProjectDocument AddDocument(ProjectDocumentDefinition definition, Guid userId, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(definition);
        var documents = LoadedDocuments;

        if (documents.Count >= MaxDocuments)
        {
            throw new ErrorBuilder()
                .WithCode(DocumentLimitReachedErrorCode)
                .WithMessage($"A project can have at most {MaxDocuments} documents.")
                .BuildValidationException();
        }

        EnsureDocumentNameFree(definition.Name, exceptDocumentId: null);

        var document = ProjectDocument.Create(definition, documents.Count + 1, DocumentChange.Create(now, userId));
        documents.Add(document);
        DocumentsConcurrencyToken = Guid.CreateVersion7();
        return document;
    }

    /// <summary>
    /// Replaces the name, short description, origin and content of a document, whose content has to be loaded.
    /// </summary>
    /// <remarks>
    /// Saving the same texts again counts as a save. The state and the place of the document stay.
    /// </remarks>
    /// <param name="documentId">The document.</param>
    /// <param name="definition">The new texts.</param>
    /// <param name="expectedVersion">The document's <see cref="ProjectDocument.ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <param name="userId">The user record of the member who saves them.</param>
    /// <param name="now">The current time.</param>
    /// <returns>The document, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such document.</exception>
    /// <exception cref="BusinessConflictException">The texts changed since that version: code <see cref="DocumentChangedErrorCode"/>.</exception>
    /// <exception cref="BusinessRuleValidationException">Another document has the name: code <see cref="DocumentNameTakenErrorCode"/>.</exception>
    public ProjectDocument UpdateDocument(Guid documentId, ProjectDocumentDefinition definition, Guid expectedVersion, Guid userId, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(definition);

        var document = FindDocument(documentId);
        EnsureDocumentVersion(document, expectedVersion);

        // The document itself is skipped, so a change of letter case of its own name is allowed
        EnsureDocumentNameFree(definition.Name, exceptDocumentId: document.Id);

        document.Update(definition, DocumentChange.Create(now, userId));
        return document;
    }

    /// <summary>
    /// Marks a document as current or outdated.
    /// </summary>
    /// <remarks>
    /// It takes no version, because it sets a value the person sees and never conflicts with a save of the texts.
    /// The state the document already has changes nothing, not even the last change.
    /// </remarks>
    /// <param name="documentId">The document.</param>
    /// <param name="state">The new state.</param>
    /// <param name="userId">The user record of the member who marks it.</param>
    /// <param name="now">The current time.</param>
    /// <returns>The document in its new state.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such document.</exception>
    public ProjectDocument MarkDocument(Guid documentId, ProjectDocumentState state, Guid userId, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(state);

        var document = FindDocument(documentId);
        document.Mark(state, DocumentChange.Create(now, userId));
        return document;
    }

    /// <summary>
    /// Moves a document to another position; the documents in between shift by one to close the gap.
    /// </summary>
    /// <remarks>
    /// A move to the document's current position changes nothing, not even the list version.
    /// The version and the last change of the documents never change on a move.
    /// </remarks>
    /// <param name="documentId">The document.</param>
    /// <param name="position">The new position, from 1 to the number of documents.</param>
    /// <param name="expectedDocumentsVersion">The <see cref="DocumentsConcurrencyToken"/> of the list the person reordered.</param>
    /// <exception cref="BusinessConflictException">The list changed since that version: code <see cref="DocumentsChangedErrorCode"/>.</exception>
    /// <exception cref="BusinessNotFoundException">The project has no such document.</exception>
    /// <exception cref="BusinessRuleValidationException">The position is outside the list: code <see cref="DocumentPositionOutOfRangeErrorCode"/>.</exception>
    public void MoveDocument(Guid documentId, int position, Guid expectedDocumentsVersion)
    {
        var documents = LoadedDocuments;
        if (expectedDocumentsVersion != DocumentsConcurrencyToken)
        {
            throw DocumentsChangedException();
        }

        var document = FindDocument(documentId);
        if (position < 1 || position > documents.Count)
        {
            var message = $"A document can move to a position from 1 to {documents.Count}.";
            throw new ErrorBuilder()
                .WithCode(DocumentPositionOutOfRangeErrorCode)
                .WithMessage(message)
                .WithDetail(nameof(ProjectDocument.Position), message)
                .BuildValidationException();
        }

        if (position == document.Position)
        {
            return;
        }

        var ordered = documents.Where(e => e != document).OrderBy(e => e.Position).ToList();
        ordered.Insert(position - 1, document);
        NumberDocuments(ordered);
        DocumentsConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Removes a document with its content; the documents after it move up by one, and boundaries that came from it lose their source.
    /// </summary>
    /// <param name="documentId">The document.</param>
    /// <param name="expectedVersion">The document's <see cref="ProjectDocument.ConcurrencyToken"/> the person saw.</param>
    /// <exception cref="BusinessNotFoundException">The project has no such document.</exception>
    /// <exception cref="BusinessConflictException">The texts changed since that version: code <see cref="DocumentChangedErrorCode"/>.</exception>
    public void RemoveDocument(Guid documentId, Guid expectedVersion)
    {
        var documents = LoadedDocuments;
        var boundaryList = LoadedBoundaryList;
        var document = FindDocument(documentId);
        EnsureDocumentVersion(document, expectedVersion);

        boundaryList.ForgetSource(documentId);
        documents.Remove(document);
        NumberDocuments(documents.OrderBy(e => e.Position));
        DocumentsConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Adds boundaries of one type after its last one, all of them or none.
    /// </summary>
    /// <param name="type">The type.</param>
    /// <param name="texts">The statements, in their order.</param>
    /// <returns>The new boundaries.</returns>
    /// <exception cref="BusinessRuleValidationException">The project would have too many boundaries: code <see cref="Boundaries.BoundaryList.LimitReachedErrorCode"/>.</exception>
    public IReadOnlyList<ProjectBoundary> AddBoundaries(BoundaryType type, IReadOnlyList<BoundaryText> texts)
    {
        ArgumentNullException.ThrowIfNull(type);
        ArgumentNullException.ThrowIfNull(texts);
        return LoadedBoundaryList.Add(type, texts);
    }

    /// <summary>
    /// Replaces the statement of a boundary.
    /// </summary>
    /// <param name="boundaryId">The boundary.</param>
    /// <param name="text">The new statement.</param>
    /// <param name="expectedVersion">The boundary's <see cref="ProjectBoundary.ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <returns>The boundary, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such boundary.</exception>
    /// <exception cref="BusinessConflictException">The boundary changed since that version: code <see cref="Boundaries.BoundaryList.BoundaryChangedErrorCode"/>.</exception>
    public ProjectBoundary ChangeBoundaryText(Guid boundaryId, BoundaryText text, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(text);
        return LoadedBoundaryList.ChangeText(boundaryId, text, expectedVersion);
    }

    /// <summary>
    /// Replaces the description of a boundary.
    /// </summary>
    /// <param name="boundaryId">The boundary.</param>
    /// <param name="description">The new description.</param>
    /// <param name="expectedVersion">The boundary's <see cref="ProjectBoundary.ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <returns>The boundary, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such boundary.</exception>
    /// <exception cref="BusinessConflictException">The boundary changed since that version: code <see cref="Boundaries.BoundaryList.BoundaryChangedErrorCode"/>.</exception>
    public ProjectBoundary DescribeBoundary(Guid boundaryId, BoundaryDescription description, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(description);
        return LoadedBoundaryList.Describe(boundaryId, description, expectedVersion);
    }

    /// <summary>
    /// Sets, replaces or removes the document a boundary comes from. The documents have to be loaded.
    /// </summary>
    /// <param name="boundaryId">The boundary.</param>
    /// <param name="documentId">A document of this project, current or outdated, or <see langword="null"/> for none.</param>
    /// <param name="expectedVersion">The boundary's <see cref="ProjectBoundary.ConcurrencyToken"/> the person saw.</param>
    /// <returns>The boundary, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such boundary.</exception>
    /// <exception cref="BusinessConflictException">The boundary changed since that version: code <see cref="Boundaries.BoundaryList.BoundaryChangedErrorCode"/>.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has no such document: code <see cref="Boundaries.BoundaryList.SourceNotFoundErrorCode"/>.</exception>
    public ProjectBoundary SetBoundarySource(Guid boundaryId, Guid? documentId, Guid expectedVersion)
    {
        var boundaryList = LoadedBoundaryList;
        if (documentId is not null && !HasDocument(documentId.Value))
        {
            const string message = "The document does not exist in this project.";
            throw new ErrorBuilder()
                .WithCode(BoundaryList.SourceNotFoundErrorCode)
                .WithMessage(message)
                .WithDetail(nameof(ProjectBoundary.SourceDocumentId), message)
                .BuildValidationException();
        }

        return boundaryList.SetSource(boundaryId, documentId, expectedVersion);
    }

    /// <summary>
    /// Moves a boundary to another place of its type or of another one; its content and its version stay.
    /// </summary>
    /// <remarks>
    /// The place is relative to a neighbor, so it keeps its meaning when others change the list in between.
    /// A move to the boundary's current place changes nothing, not even the version of the list.
    /// </remarks>
    /// <param name="boundaryId">The boundary.</param>
    /// <param name="type">The target type.</param>
    /// <param name="afterBoundaryId">The boundary of the target type to follow, or <see langword="null"/> for the first place.</param>
    /// <returns>The moved boundary.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such boundary.</exception>
    /// <exception cref="BusinessConflictException">The neighbor is not another boundary of the target type: code <see cref="Boundaries.BoundaryList.MoveTargetChangedErrorCode"/>.</exception>
    public ProjectBoundary MoveBoundary(Guid boundaryId, BoundaryType type, Guid? afterBoundaryId)
    {
        ArgumentNullException.ThrowIfNull(type);
        return LoadedBoundaryList.Move(boundaryId, type, afterBoundaryId);
    }

    /// <summary>
    /// Makes a boundary the last one of another type; its content and its version stay. The type it already has changes nothing.
    /// </summary>
    /// <param name="boundaryId">The boundary.</param>
    /// <param name="type">The new type.</param>
    /// <returns>The moved boundary.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such boundary.</exception>
    public ProjectBoundary ChangeBoundaryType(Guid boundaryId, BoundaryType type)
    {
        ArgumentNullException.ThrowIfNull(type);
        return LoadedBoundaryList.ChangeType(boundaryId, type);
    }

    /// <summary>
    /// Copies a boundary with its text, description, source and module. The copy follows it in the same type; the original and its version stay.
    /// </summary>
    /// <param name="boundaryId">The boundary.</param>
    /// <returns>The copy, a new boundary with a new id.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such boundary.</exception>
    /// <exception cref="BusinessRuleValidationException">The project would have too many boundaries: code <see cref="Boundaries.BoundaryList.LimitReachedErrorCode"/>.</exception>
    public ProjectBoundary DuplicateBoundary(Guid boundaryId) => LoadedBoundaryList.Duplicate(boundaryId);

    /// <summary>
    /// Removes a boundary; those after it move up by one, and risks lose their links to it.
    /// </summary>
    /// <param name="boundaryId">The boundary.</param>
    /// <returns>A copy that <see cref="RestoreBoundary"/> can put back.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such boundary.</exception>
    public DeletedBoundary RemoveBoundary(Guid boundaryId)
    {
        var riskList = LoadedRiskList;
        var deleted = LoadedBoundaryList.Remove(boundaryId);
        return deleted with { LinkedRiskIds = riskList.ForgetBoundary(boundaryId) };
    }

    /// <summary>
    /// Puts a removed boundary back, as a new one with a new id. The documents and the modules have to be loaded.
    /// </summary>
    /// <remarks>
    /// It returns after the nearest former neighbor that is still in its type, else to the first place. A source or a module that no longer exists is left out.
    /// Risks that were linked to it are linked again, unless they are gone or have another boundary by now.
    /// </remarks>
    /// <param name="deleted">The copy.</param>
    /// <returns>The new boundary, and whether its source or its module was left out.</returns>
    /// <exception cref="BusinessRuleValidationException">The project would have too many boundaries: code <see cref="Boundaries.BoundaryList.LimitReachedErrorCode"/>.</exception>
    public RestoredBoundary RestoreBoundary(DeletedBoundary deleted)
    {
        ArgumentNullException.ThrowIfNull(deleted);
        var (boundaryList, riskList, variantPlan) = (LoadedBoundaryList, LoadedRiskList, LoadedVariantPlan);
        var isSourceGone = deleted.SourceDocumentId is not null && !HasDocument(deleted.SourceDocumentId.Value);
        var isModuleGone = deleted.ModuleId is not null && !variantPlan.HasModule(deleted.ModuleId.Value);
        var boundary = boundaryList.Restore(deleted, isSourceGone ? null : deleted.SourceDocumentId, isModuleGone ? null : deleted.ModuleId);
        riskList.RememberBoundary(deleted.LinkedRiskIds, boundary.Id);
        return new RestoredBoundary(boundary, isSourceGone, isModuleGone);
    }

    /// <summary>
    /// Adds risks after the last one, all of them or none.
    /// </summary>
    /// <param name="texts">The statements, in their order.</param>
    /// <returns>The new risks.</returns>
    /// <exception cref="BusinessRuleValidationException">The project would have too many risks: code <see cref="Risks.RiskList.LimitReachedErrorCode"/>.</exception>
    public IReadOnlyList<ProjectRisk> AddRisks(IReadOnlyList<RiskText> texts)
    {
        ArgumentNullException.ThrowIfNull(texts);
        return LoadedRiskList.Add(texts);
    }

    /// <summary>
    /// Replaces the statement of a risk.
    /// </summary>
    /// <param name="riskId">The risk.</param>
    /// <param name="text">The new statement.</param>
    /// <param name="expectedVersion">The risk's <see cref="ProjectRisk.ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <returns>The risk, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such risk.</exception>
    /// <exception cref="BusinessConflictException">The risk changed since that version: code <see cref="Risks.RiskList.RiskChangedErrorCode"/>.</exception>
    public ProjectRisk ChangeRiskText(Guid riskId, RiskText text, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(text);
        var risk = LoadedRiskList.FindInVersion(riskId, expectedVersion);
        risk.ChangeText(text);
        return risk;
    }

    /// <summary>
    /// Replaces the description of a risk.
    /// </summary>
    /// <param name="riskId">The risk.</param>
    /// <param name="description">The new description.</param>
    /// <param name="expectedVersion">The risk's <see cref="ProjectRisk.ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <returns>The risk, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such risk.</exception>
    /// <exception cref="BusinessConflictException">The risk changed since that version: code <see cref="Risks.RiskList.RiskChangedErrorCode"/>.</exception>
    public ProjectRisk DescribeRisk(Guid riskId, RiskDescription description, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(description);
        var risk = LoadedRiskList.FindInVersion(riskId, expectedVersion);
        risk.Describe(description);
        return risk;
    }

    /// <summary>
    /// Sets, replaces or removes the picked cell of the matrix.
    /// </summary>
    /// <param name="riskId">The risk.</param>
    /// <param name="rating">The picked cell, or <see langword="null"/> for a risk that is not rated.</param>
    /// <param name="expectedVersion">The risk's <see cref="ProjectRisk.ConcurrencyToken"/> the person saw.</param>
    /// <returns>The risk, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such risk.</exception>
    /// <exception cref="BusinessConflictException">The risk changed since that version: code <see cref="Risks.RiskList.RiskChangedErrorCode"/>.</exception>
    public ProjectRisk RateRisk(Guid riskId, RiskRating? rating, Guid expectedVersion)
    {
        var risk = LoadedRiskList.FindInVersion(riskId, expectedVersion);
        risk.Rate(rating);
        return risk;
    }

    /// <summary>
    /// Sets, replaces or removes the known impact of a risk in man-hours.
    /// </summary>
    /// <param name="riskId">The risk.</param>
    /// <param name="impactMh">The impact, or <see langword="null"/> to use the share of the picked cell.</param>
    /// <param name="expectedVersion">The risk's <see cref="ProjectRisk.ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <returns>The risk, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such risk.</exception>
    /// <exception cref="BusinessConflictException">The risk changed since that version: code <see cref="Risks.RiskList.RiskChangedErrorCode"/>.</exception>
    public ProjectRisk SetRiskImpactMh(Guid riskId, RiskImpactMh? impactMh, Guid expectedVersion)
    {
        var risk = LoadedRiskList.FindInVersion(riskId, expectedVersion);
        risk.SetImpactMh(impactMh);
        return risk;
    }

    /// <summary>
    /// Sets, replaces or removes what the team does about a risk. The note about it stays.
    /// </summary>
    /// <param name="riskId">The risk.</param>
    /// <param name="response">The response, or <see langword="null"/> for none.</param>
    /// <param name="expectedVersion">The risk's <see cref="ProjectRisk.ConcurrencyToken"/> the person saw.</param>
    /// <returns>The risk, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such risk.</exception>
    /// <exception cref="BusinessConflictException">The risk changed since that version: code <see cref="Risks.RiskList.RiskChangedErrorCode"/>.</exception>
    public ProjectRisk RespondToRisk(Guid riskId, RiskResponse? response, Guid expectedVersion)
    {
        var risk = LoadedRiskList.FindInVersion(riskId, expectedVersion);
        risk.Respond(response);
        return risk;
    }

    /// <summary>
    /// Replaces the note about the response to a risk.
    /// </summary>
    /// <param name="riskId">The risk.</param>
    /// <param name="note">The new note.</param>
    /// <param name="expectedVersion">The risk's <see cref="ProjectRisk.ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <returns>The risk, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such risk.</exception>
    /// <exception cref="BusinessConflictException">The risk changed since that version: code <see cref="Risks.RiskList.RiskChangedErrorCode"/>.</exception>
    public ProjectRisk NoteRiskResponse(Guid riskId, RiskResponseNote note, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(note);
        var risk = LoadedRiskList.FindInVersion(riskId, expectedVersion);
        risk.NoteResponse(note);
        return risk;
    }

    /// <summary>
    /// Sets, replaces or removes the work item a risk would hit. The work items have to be loaded.
    /// </summary>
    /// <param name="riskId">The risk.</param>
    /// <param name="itemId">A work item of this project, or <see langword="null"/> for none.</param>
    /// <param name="expectedVersion">The risk's <see cref="ProjectRisk.ConcurrencyToken"/> the person saw.</param>
    /// <returns>The risk, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such risk.</exception>
    /// <exception cref="BusinessConflictException">The risk changed since that version: code <see cref="Risks.RiskList.RiskChangedErrorCode"/>.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has no such work item: code <see cref="Risks.RiskList.WorkItemNotFoundErrorCode"/>.</exception>
    public ProjectRisk LinkRiskToWorkItem(Guid riskId, Guid? itemId, Guid expectedVersion)
    {
        var riskList = LoadedRiskList;
        if (itemId is not null && !HasWorkItem(itemId.Value))
        {
            throw LinkNotFoundException(RiskList.WorkItemNotFoundErrorCode, nameof(ProjectRisk.WorkItemId), "The work item does not exist in this project.");
        }

        var risk = riskList.FindInVersion(riskId, expectedVersion);
        risk.LinkToWorkItem(itemId);
        return risk;
    }

    /// <summary>
    /// Sets, replaces or removes the boundary a risk comes from. The boundaries have to be loaded.
    /// </summary>
    /// <param name="riskId">The risk.</param>
    /// <param name="boundaryId">A boundary of this project, or <see langword="null"/> for none.</param>
    /// <param name="expectedVersion">The risk's <see cref="ProjectRisk.ConcurrencyToken"/> the person saw.</param>
    /// <returns>The risk, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such risk.</exception>
    /// <exception cref="BusinessConflictException">The risk changed since that version: code <see cref="Risks.RiskList.RiskChangedErrorCode"/>.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has no such boundary: code <see cref="Risks.RiskList.BoundaryNotFoundErrorCode"/>.</exception>
    public ProjectRisk LinkRiskToBoundary(Guid riskId, Guid? boundaryId, Guid expectedVersion)
    {
        var riskList = LoadedRiskList;
        if (boundaryId is not null && !HasBoundary(boundaryId.Value))
        {
            throw LinkNotFoundException(RiskList.BoundaryNotFoundErrorCode, nameof(ProjectRisk.BoundaryId), "The boundary does not exist in this project.");
        }

        var risk = riskList.FindInVersion(riskId, expectedVersion);
        risk.LinkToBoundary(boundaryId);
        return risk;
    }

    /// <summary>
    /// Moves a risk. The place it already has changes nothing.
    /// </summary>
    /// <param name="riskId">The risk.</param>
    /// <param name="afterRiskId">The risk to follow, or <see langword="null"/> for the first place.</param>
    /// <returns>The risk, in its former version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such risk.</exception>
    /// <exception cref="BusinessConflictException">The risk to follow no longer exists: code <see cref="Risks.RiskList.MoveTargetChangedErrorCode"/>.</exception>
    public ProjectRisk MoveRisk(Guid riskId, Guid? afterRiskId) => LoadedRiskList.Move(riskId, afterRiskId);

    /// <summary>
    /// Copies a risk with everything it has, directly after the original.
    /// </summary>
    /// <param name="riskId">The risk.</param>
    /// <returns>The copy, a new risk with a new id.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such risk.</exception>
    /// <exception cref="BusinessRuleValidationException">The project would have too many risks: code <see cref="Risks.RiskList.LimitReachedErrorCode"/>.</exception>
    public ProjectRisk DuplicateRisk(Guid riskId) => LoadedRiskList.Duplicate(riskId);

    /// <summary>
    /// Removes a risk; those after it move up by one.
    /// </summary>
    /// <param name="riskId">The risk.</param>
    /// <returns>A copy that <see cref="RestoreRisk"/> can put back.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such risk.</exception>
    public DeletedRisk RemoveRisk(Guid riskId) => LoadedRiskList.Remove(riskId);

    /// <summary>
    /// Puts a removed risk back, as a new one with a new id. The work items, the boundaries and the modules have to be loaded.
    /// </summary>
    /// <remarks>
    /// It returns after the nearest former neighbor that still exists, else to the first place. A link to an entry that no longer exists is left out, and so is such a module.
    /// </remarks>
    /// <param name="deleted">The copy.</param>
    /// <returns>The new risk, and what was left out.</returns>
    /// <exception cref="BusinessRuleValidationException">The project would have too many risks: code <see cref="Risks.RiskList.LimitReachedErrorCode"/>.</exception>
    public RestoredRisk RestoreRisk(DeletedRisk deleted)
    {
        ArgumentNullException.ThrowIfNull(deleted);
        var (riskList, items, boundaries, variantPlan) = (LoadedRiskList, LoadedWorkBreakdown.Items, LoadedBoundaryList.Boundaries, LoadedVariantPlan);
        var isItemGone = deleted.WorkItemId is not null && items.All(e => e.Id != deleted.WorkItemId);
        var isBoundaryGone = deleted.BoundaryId is not null && boundaries.All(e => e.Id != deleted.BoundaryId);
        var isModuleGone = deleted.ModuleId is not null && !variantPlan.HasModule(deleted.ModuleId.Value);
        var risk = riskList.Restore(deleted with
        {
            WorkItemId = isItemGone ? null : deleted.WorkItemId,
            BoundaryId = isBoundaryGone ? null : deleted.BoundaryId,
            ModuleId = isModuleGone ? null : deleted.ModuleId,
        });
        return new RestoredRisk(risk, isItemGone, isBoundaryGone, isModuleGone);
    }

    /// <summary>
    /// Adds a work item after its last sibling.
    /// </summary>
    /// <param name="areaId">The area.</param>
    /// <param name="parentWorkItemId">The parent, or <see langword="null"/> for the top level of the area.</param>
    /// <param name="name">The name.</param>
    /// <returns>The new item.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such area, or the area no such item.</exception>
    /// <exception cref="BusinessRuleValidationException">
    /// The project has <see cref="WorkItems.WorkBreakdown.MaxItems"/> items (<see cref="WorkItems.WorkBreakdown.LimitReachedErrorCode"/>), or the parent is on the deepest level (<see cref="WorkItems.WorkBreakdown.TooDeepErrorCode"/>).
    /// </exception>
    public ProjectWorkItem AddWorkItem(Guid areaId, Guid? parentWorkItemId, WorkItemName name)
    {
        ArgumentNullException.ThrowIfNull(name);
        var workBreakdown = LoadedWorkBreakdown;
        return workBreakdown.Add(FindArea(areaId).Id, parentWorkItemId, name);
    }

    /// <summary>
    /// Renames a work item.
    /// </summary>
    /// <param name="itemId">The item.</param>
    /// <param name="name">The new name.</param>
    /// <param name="expectedVersion">The item's <see cref="ProjectWorkItem.ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <returns>The item, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such item.</exception>
    /// <exception cref="BusinessConflictException">The item changed since that version: code <see cref="WorkItems.WorkBreakdown.ItemChangedErrorCode"/>.</exception>
    public ProjectWorkItem RenameWorkItem(Guid itemId, WorkItemName name, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(name);
        return LoadedWorkBreakdown.Rename(itemId, name, expectedVersion);
    }

    /// <summary>
    /// Replaces the description of a work item.
    /// </summary>
    /// <param name="itemId">The item.</param>
    /// <param name="description">The new description.</param>
    /// <param name="expectedVersion">The item's <see cref="ProjectWorkItem.ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <returns>The item, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such item.</exception>
    /// <exception cref="BusinessConflictException">The item changed since that version: code <see cref="WorkItems.WorkBreakdown.ItemChangedErrorCode"/>.</exception>
    public ProjectWorkItem DescribeWorkItem(Guid itemId, WorkItemDescription description, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(description);
        return LoadedWorkBreakdown.Describe(itemId, description, expectedVersion);
    }

    /// <summary>
    /// Stores, replaces or removes the estimate of a work item without children.
    /// </summary>
    /// <param name="itemId">The item.</param>
    /// <param name="estimate">The estimate, or <see langword="null"/> to remove it.</param>
    /// <param name="expectedVersion">The item's <see cref="ProjectWorkItem.EstimateConcurrencyToken"/> the person saw when they started editing.</param>
    /// <returns>The item, with its new estimate version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such item.</exception>
    /// <exception cref="BusinessRuleValidationException">The item has children: code <see cref="WorkItems.WorkBreakdown.ItemIsBranchErrorCode"/>.</exception>
    /// <exception cref="BusinessConflictException">The estimate changed since that version: code <see cref="WorkItems.WorkBreakdown.EstimateChangedErrorCode"/>.</exception>
    public ProjectWorkItem EstimateWorkItem(Guid itemId, ThreePointEstimate? estimate, Guid expectedVersion)
        => LoadedWorkBreakdown.Estimate(itemId, estimate, expectedVersion);

    /// <summary>
    /// Moves a work item with everything below it to another place, also in another area.
    /// </summary>
    /// <remarks>
    /// The place is relative to a neighbor, so it keeps its meaning when others change the tree in between.
    /// A move to the item's current place changes nothing, not even the version of the breakdown.
    /// The items keep their own modules, unless the new parent has or follows one; then they follow it too.
    /// </remarks>
    /// <param name="itemId">The item.</param>
    /// <param name="areaId">The target area.</param>
    /// <param name="parentWorkItemId">The target parent, or <see langword="null"/> for the top level of the area.</param>
    /// <param name="afterItemId">The child of the target parent to follow, or <see langword="null"/> for the first place.</param>
    /// <returns>The moved item, and the own modules the move removed.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such item or area.</exception>
    /// <exception cref="BusinessConflictException">The parent or the neighbor is no longer there: code <see cref="WorkItems.WorkBreakdown.MoveTargetChangedErrorCode"/>.</exception>
    /// <exception cref="BusinessRuleValidationException">
    /// The target is the item itself or below it (<see cref="WorkItems.WorkBreakdown.MoveIntoItselfErrorCode"/>), or the tree would get too deep (<see cref="WorkItems.WorkBreakdown.TooDeepErrorCode"/>).
    /// </exception>
    public MovedWorkItem MoveWorkItem(Guid itemId, Guid areaId, Guid? parentWorkItemId, Guid? afterItemId)
    {
        var workBreakdown = LoadedWorkBreakdown;
        return workBreakdown.Move(itemId, FindArea(areaId).Id, parentWorkItemId, afterItemId);
    }

    /// <summary>
    /// Copies a work item with everything below it, as its next sibling.
    /// </summary>
    /// <param name="itemId">The item.</param>
    /// <returns>The copies, the copy of the item first and each parent before its children.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such item.</exception>
    /// <exception cref="BusinessRuleValidationException">The project would have too many items: code <see cref="WorkItems.WorkBreakdown.LimitReachedErrorCode"/>.</exception>
    public IReadOnlyList<ProjectWorkItem> DuplicateWorkItem(Guid itemId) => LoadedWorkBreakdown.Duplicate(itemId);

    /// <summary>
    /// Removes a work item with everything below it. Risks lose their links to these items.
    /// </summary>
    /// <param name="itemId">The item.</param>
    /// <returns>A copy that <see cref="RestoreWorkItems"/> can put back.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such item.</exception>
    public DeletedWorkItems RemoveWorkItem(Guid itemId)
    {
        var riskList = LoadedRiskList;
        var deleted = LoadedWorkBreakdown.Remove(itemId);
        return deleted with { RiskLinks = riskList.ForgetWorkItems(deleted.Items.Select(e => e.Id).ToHashSet()) };
    }

    /// <summary>
    /// Puts removed work items back, as new items with new ids. The modules have to be loaded.
    /// </summary>
    /// <remarks>
    /// They return after the nearest former sibling that is still there.
    /// When their former parent is gone or can no longer hold them, they go to the end of the area's top level.
    /// Risks that were linked to them are linked again, unless they are gone or have another work item by now.
    /// Their own modules return too, except those that no longer exist, and all of them when the parent has or follows a module by now.
    /// </remarks>
    /// <param name="deleted">The copy.</param>
    /// <returns>The new items, their ids by the former ones, and where they went.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such area.</exception>
    /// <exception cref="BusinessRuleValidationException">
    /// The project would have too many items (<see cref="WorkItems.WorkBreakdown.LimitReachedErrorCode"/>), or the copy is not a valid subtree (<see cref="WorkItems.WorkBreakdown.RestoreInvalidErrorCode"/>).
    /// </exception>
    public RestoredWorkItems RestoreWorkItems(DeletedWorkItems deleted)
    {
        ArgumentNullException.ThrowIfNull(deleted);
        var (workBreakdown, riskList, variantPlan) = (LoadedWorkBreakdown, LoadedRiskList, LoadedVariantPlan);
        FindArea(deleted.AreaId);
        var restored = workBreakdown.Restore(deleted, variantPlan);
        riskList.RememberWorkItems(deleted.RiskLinks, restored.NewIds);
        return restored;
    }

    /// <summary>
    /// Adds a module after the last one, in the first color that the fewest modules have.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <returns>The new module.</returns>
    /// <exception cref="BusinessRuleValidationException">
    /// The project has <see cref="Variants.VariantPlan.MaxModules"/> modules (<see cref="Variants.VariantPlan.ModuleLimitReachedErrorCode"/>), or another one has the name (<see cref="Variants.VariantPlan.ModuleNameTakenErrorCode"/>).
    /// </exception>
    public ProjectModule AddModule(ModuleName name)
    {
        ArgumentNullException.ThrowIfNull(name);
        return LoadedVariantPlan.AddModule(name);
    }

    /// <summary>
    /// Renames a module.
    /// </summary>
    /// <param name="moduleId">The module.</param>
    /// <param name="name">The new name.</param>
    /// <param name="expectedVersion">The module's <see cref="ProjectModule.ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <returns>The module, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such module.</exception>
    /// <exception cref="BusinessConflictException">The module changed since that version: code <see cref="Variants.VariantPlan.ModuleChangedErrorCode"/>.</exception>
    /// <exception cref="BusinessRuleValidationException">Another module has the name: code <see cref="Variants.VariantPlan.ModuleNameTakenErrorCode"/>.</exception>
    public ProjectModule RenameModule(Guid moduleId, ModuleName name, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(name);
        return LoadedVariantPlan.RenameModule(moduleId, name, expectedVersion);
    }

    /// <summary>
    /// Replaces the description of a module.
    /// </summary>
    /// <param name="moduleId">The module.</param>
    /// <param name="description">The new description.</param>
    /// <param name="expectedVersion">The module's <see cref="ProjectModule.ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <returns>The module, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such module.</exception>
    /// <exception cref="BusinessConflictException">The module changed since that version: code <see cref="Variants.VariantPlan.ModuleChangedErrorCode"/>.</exception>
    public ProjectModule DescribeModule(Guid moduleId, ModuleDescription description, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(description);
        return LoadedVariantPlan.DescribeModule(moduleId, description, expectedVersion);
    }

    /// <summary>
    /// Replaces the color of a module.
    /// </summary>
    /// <param name="moduleId">The module.</param>
    /// <param name="color">The new color, which other modules may have too.</param>
    /// <param name="expectedVersion">The module's <see cref="ProjectModule.ConcurrencyToken"/> the person saw.</param>
    /// <returns>The module, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such module.</exception>
    /// <exception cref="BusinessConflictException">The module changed since that version: code <see cref="Variants.VariantPlan.ModuleChangedErrorCode"/>.</exception>
    public ProjectModule RecolorModule(Guid moduleId, ModuleColor color, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(color);
        return LoadedVariantPlan.RecolorModule(moduleId, color, expectedVersion);
    }

    /// <summary>
    /// Moves a module. The place it already has changes nothing.
    /// </summary>
    /// <param name="moduleId">The module.</param>
    /// <param name="afterModuleId">The module to follow, or <see langword="null"/> for the first place.</param>
    /// <returns>The module, in its former version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such module.</exception>
    /// <exception cref="BusinessConflictException">The module to follow no longer exists: code <see cref="Variants.VariantPlan.ModuleMoveTargetChangedErrorCode"/>.</exception>
    public ProjectModule MoveModule(Guid moduleId, Guid? afterModuleId) => LoadedVariantPlan.MoveModule(moduleId, afterModuleId);

    /// <summary>
    /// Counts the entries that have a module, their own or one they follow.
    /// </summary>
    /// <remarks>
    /// Work items with children do not count. Neither does a risk whose own module has no effect, because its work item has another one.
    /// </remarks>
    /// <param name="moduleId">The module.</param>
    /// <returns>The numbers.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such module.</exception>
    public ModuleEntryCounts CountEntries(Guid moduleId)
    {
        var (workBreakdown, riskList, boundaryList) = (LoadedWorkBreakdown, LoadedRiskList, LoadedBoundaryList);
        LoadedVariantPlan.FindModule(moduleId);

        var modulesOfItems = workBreakdown.ModulesOfItems();
        return new ModuleEntryCounts(
            workBreakdown.LeavesOf().Count(e => modulesOfItems[e.Id] == moduleId),
            riskList.Risks.Count(e => ((e.WorkItemId is not null ? modulesOfItems[e.WorkItemId.Value] : null) ?? e.ModuleId) == moduleId),
            boundaryList.Boundaries.Count(e => e.ModuleId == moduleId));
    }

    /// <summary>
    /// Removes a module from the project, its variants and all entries that have it; the modules after it move up by one. The entries stay.
    /// </summary>
    /// <param name="moduleId">The module.</param>
    /// <param name="expected">The numbers of entries the person agreed to. Fewer than that is fine.</param>
    /// <exception cref="BusinessNotFoundException">The project has no such module.</exception>
    /// <exception cref="BusinessConflictException">More entries have it by now: code <see cref="Variants.VariantPlan.ModuleEntriesChangedErrorCode"/>.</exception>
    public void RemoveModule(Guid moduleId, ModuleEntryCounts expected)
    {
        ArgumentNullException.ThrowIfNull(expected);

        var counts = CountEntries(moduleId);
        if (counts.WorkItems > expected.WorkItems || counts.Risks > expected.Risks || counts.Boundaries > expected.Boundaries)
        {
            throw new ErrorBuilder()
                .WithCode(VariantPlan.ModuleEntriesChangedErrorCode)
                .WithMessage("More entries have the module by now.")
                .BuildConflictException();
        }

        LoadedWorkBreakdown.ForgetModule(moduleId);
        LoadedRiskList.ForgetModule(moduleId);
        LoadedBoundaryList.ForgetModule(moduleId);
        LoadedVariantPlan.RemoveModule(moduleId);
    }

    /// <summary>
    /// Sets or removes the own module of a work item. Everything below follows it, so the own modules there are removed.
    /// </summary>
    /// <param name="itemId">The item.</param>
    /// <param name="moduleId">A module of this project, or <see langword="null"/> for none.</param>
    /// <param name="expectedVersion">The item's <see cref="ProjectWorkItem.ModuleConcurrencyToken"/> the person saw.</param>
    /// <returns>Every own module that changed, that of the item first. Empty when the item has this module already.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such item.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has no such module: code <see cref="Variants.VariantPlan.ModuleNotFoundErrorCode"/>.</exception>
    /// <exception cref="BusinessConflictException">
    /// The module of the item changed since that version (<see cref="Variants.VariantPlan.EntryModuleChangedErrorCode"/>), or the item follows one above it (<see cref="WorkItems.WorkBreakdown.FollowsModuleErrorCode"/>).
    /// </exception>
    public IReadOnlyList<ModuleChange> AssignWorkItem(Guid itemId, Guid? moduleId, Guid expectedVersion)
    {
        var (workBreakdown, variantPlan) = (LoadedWorkBreakdown, LoadedVariantPlan);
        return workBreakdown.AssignModule(itemId, moduleId, expectedVersion, variantPlan);
    }

    /// <summary>
    /// Undoes an assignment or a move: gives a work item and the items below it the own modules they had before.
    /// </summary>
    /// <remarks>
    /// An item below is left alone when it is gone, moved away or was assigned again, when its module no longer exists, or when another item on its way has a module by now.
    /// </remarks>
    /// <param name="itemId">The item.</param>
    /// <param name="moduleId">The module it had, or <see langword="null"/>. A module that no longer exists counts as none.</param>
    /// <param name="expectedVersion">The item's <see cref="ProjectWorkItem.ModuleConcurrencyToken"/> after the change that is undone.</param>
    /// <param name="below">The modules the items below it had.</param>
    /// <returns>Every own module that changed.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such item.</exception>
    /// <exception cref="BusinessConflictException">
    /// The module of the item changed since that version (<see cref="Variants.VariantPlan.EntryModuleChangedErrorCode"/>), or the item follows one above it (<see cref="WorkItems.WorkBreakdown.FollowsModuleErrorCode"/>).
    /// </exception>
    public IReadOnlyList<ModuleChange> RestoreWorkItemModules(Guid itemId, Guid? moduleId, Guid expectedVersion, IReadOnlyList<ModuleToRestore> below)
    {
        ArgumentNullException.ThrowIfNull(below);
        var (workBreakdown, variantPlan) = (LoadedWorkBreakdown, LoadedVariantPlan);
        return workBreakdown.RestoreModules(itemId, moduleId, expectedVersion, below, variantPlan);
    }

    /// <summary>
    /// Sets or removes the own module of a risk. The work items have to be loaded, because a risk that follows its work item cannot be assigned.
    /// </summary>
    /// <param name="riskId">The risk.</param>
    /// <param name="moduleId">A module of this project, or <see langword="null"/> for none.</param>
    /// <param name="expectedVersion">The risk's <see cref="ProjectRisk.ModuleConcurrencyToken"/> the person saw.</param>
    /// <returns>The risk. It keeps its version when it has this module already.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such risk.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has no such module: code <see cref="Variants.VariantPlan.ModuleNotFoundErrorCode"/>.</exception>
    /// <exception cref="BusinessConflictException">
    /// The module of the risk changed since that version (<see cref="Variants.VariantPlan.EntryModuleChangedErrorCode"/>), or the risk follows its work item (<see cref="Risks.RiskList.FollowsWorkItemErrorCode"/>).
    /// </exception>
    public ProjectRisk AssignRisk(Guid riskId, Guid? moduleId, Guid expectedVersion)
    {
        var (workBreakdown, riskList, variantPlan) = (LoadedWorkBreakdown, LoadedRiskList, LoadedVariantPlan);
        var risk = riskList.FindForAssignment(riskId, expectedVersion);
        if (risk.WorkItemId is not null && workBreakdown.ModuleOf(risk.WorkItemId.Value) is not null)
        {
            throw new ErrorBuilder()
                .WithCode(RiskList.FollowsWorkItemErrorCode)
                .WithMessage("The risk follows the module of its work item.")
                .BuildConflictException();
        }

        variantPlan.EnsureHasModule(moduleId);
        risk.AssignTo(moduleId);
        return risk;
    }

    /// <summary>
    /// Sets or removes the own module of a boundary.
    /// </summary>
    /// <param name="boundaryId">The boundary.</param>
    /// <param name="moduleId">A module of this project, or <see langword="null"/> for none.</param>
    /// <param name="expectedVersion">The boundary's <see cref="ProjectBoundary.ModuleConcurrencyToken"/> the person saw.</param>
    /// <returns>The boundary. It keeps its version when it has this module already.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such boundary.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has no such module: code <see cref="Variants.VariantPlan.ModuleNotFoundErrorCode"/>.</exception>
    /// <exception cref="BusinessConflictException">The module of the boundary changed since that version: code <see cref="Variants.VariantPlan.EntryModuleChangedErrorCode"/>.</exception>
    public ProjectBoundary AssignBoundary(Guid boundaryId, Guid? moduleId, Guid expectedVersion)
    {
        var (boundaryList, variantPlan) = (LoadedBoundaryList, LoadedVariantPlan);
        return boundaryList.AssignModule(boundaryId, moduleId, expectedVersion, variantPlan);
    }

    /// <summary>
    /// Adds a variant without modules after the last one.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <returns>The new variant.</returns>
    /// <exception cref="BusinessRuleValidationException">
    /// The project has <see cref="Variants.VariantPlan.MaxVariants"/> variants (<see cref="Variants.VariantPlan.VariantLimitReachedErrorCode"/>), or another one has the name (<see cref="Variants.VariantPlan.VariantNameTakenErrorCode"/>).
    /// </exception>
    public ProjectVariant AddVariant(VariantName name)
    {
        ArgumentNullException.ThrowIfNull(name);
        return LoadedVariantPlan.AddVariant(name);
    }

    /// <summary>
    /// Renames a variant.
    /// </summary>
    /// <param name="variantId">The variant.</param>
    /// <param name="name">The new name.</param>
    /// <param name="expectedVersion">The variant's <see cref="ProjectVariant.ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <returns>The variant, with its new version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such variant.</exception>
    /// <exception cref="BusinessConflictException">The variant changed since that version: code <see cref="Variants.VariantPlan.VariantChangedErrorCode"/>.</exception>
    /// <exception cref="BusinessRuleValidationException">Another variant has the name: code <see cref="Variants.VariantPlan.VariantNameTakenErrorCode"/>.</exception>
    public ProjectVariant RenameVariant(Guid variantId, VariantName name, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(name);
        return LoadedVariantPlan.RenameVariant(variantId, name, expectedVersion);
    }

    /// <summary>
    /// Adds a module to a variant or removes it. The state it already has changes nothing.
    /// </summary>
    /// <param name="variantId">The variant.</param>
    /// <param name="moduleId">The module.</param>
    /// <param name="isIncluded">Whether the variant contains the module afterwards.</param>
    /// <returns>The variant, in its former version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such variant.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has no such module: code <see cref="Variants.VariantPlan.ModuleNotFoundErrorCode"/>.</exception>
    public ProjectVariant IncludeModule(Guid variantId, Guid moduleId, bool isIncluded) => LoadedVariantPlan.IncludeModule(variantId, moduleId, isIncluded);

    /// <summary>
    /// Moves a variant. The place it already has changes nothing.
    /// </summary>
    /// <param name="variantId">The variant.</param>
    /// <param name="afterVariantId">The variant to follow, or <see langword="null"/> for the first place.</param>
    /// <returns>The variant, in its former version.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such variant.</exception>
    /// <exception cref="BusinessConflictException">The variant to follow no longer exists: code <see cref="Variants.VariantPlan.VariantMoveTargetChangedErrorCode"/>.</exception>
    public ProjectVariant MoveVariant(Guid variantId, Guid? afterVariantId) => LoadedVariantPlan.MoveVariant(variantId, afterVariantId);

    /// <summary>
    /// Copies a variant with its modules, directly after the original and with the next free number in its name.
    /// </summary>
    /// <param name="variantId">The variant.</param>
    /// <returns>The copy, a new variant with a new id.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such variant.</exception>
    /// <exception cref="BusinessRuleValidationException">The project has <see cref="Variants.VariantPlan.MaxVariants"/> variants: code <see cref="Variants.VariantPlan.VariantLimitReachedErrorCode"/>.</exception>
    public ProjectVariant DuplicateVariant(Guid variantId) => LoadedVariantPlan.DuplicateVariant(variantId);

    /// <summary>
    /// Removes a variant; those after it move up by one. Modules and entries stay.
    /// </summary>
    /// <param name="variantId">The variant.</param>
    /// <exception cref="BusinessNotFoundException">The project has no such variant.</exception>
    public void RemoveVariant(Guid variantId) => LoadedVariantPlan.RemoveVariant(variantId);

    /// <summary>
    /// Calculates the effort of the whole project from its work items without children.
    /// </summary>
    /// <remarks>
    /// The range is narrower than the ranges of the areas added up, because surprises in different areas partly cancel out.
    /// </remarks>
    /// <returns>The total.</returns>
    public EffortTotal CalculateEffort() => TotalOf(LoadedWorkBreakdown.LeavesOf());

    /// <summary>
    /// Calculates the effort of one area from its work items without children.
    /// </summary>
    /// <param name="areaId">The area.</param>
    /// <returns>The total.</returns>
    /// <exception cref="BusinessNotFoundException">The project has no such area.</exception>
    public EffortTotal CalculateAreaEffort(Guid areaId)
    {
        var workBreakdown = LoadedWorkBreakdown;
        return TotalOf(workBreakdown.LeavesOf(FindArea(areaId).Id));
    }

    /// <summary>
    /// Calculates the effort to keep aside for the risks. The work items have to be loaded.
    /// </summary>
    /// <remarks>
    /// The reserve stands beside <see cref="CalculateEffort"/> and is not part of it.
    /// </remarks>
    /// <returns>The reserve, and how many risks it leaves out.</returns>
    public RiskReserve CalculateRiskReserve() => RiskReserve.Of(LoadedRiskList.Risks, CalculateEffort().Effort?.Expected);

    /// <summary>
    /// Calculates everything an overview of the project shows: totals by area, the final numbers, the risk range, what stands out and what is left to do.
    /// </summary>
    /// <remarks>
    /// The work items, risks, boundaries, modules, variants and documents have to be loaded, the documents without their contents. Nothing in the project changes.
    /// </remarks>
    /// <param name="variantId">The variant whose entries count, or <see langword="null"/> for all work.</param>
    /// <returns>The summary, with exact numbers in man-hours.</returns>
    /// <exception cref="BusinessRuleValidationException">The project has no such variant: code <see cref="Variants.VariantPlan.ExportVariantNotFoundErrorCode"/>.</exception>
    public ProjectSummary CalculateSummary(Guid? variantId = null)
        => SummaryCalculator.Calculate(this, ContentOf(variantId), LoadedWorkBreakdown, LoadedRiskList, LoadedBoundaryList, LoadedVariantPlan, LoadedDocuments);

    /// <summary>
    /// Finds the entries that a variant contains. The work items, risks, boundaries, modules and variants have to be loaded.
    /// </summary>
    /// <param name="variantId">The variant, or <see langword="null"/> for all work.</param>
    /// <returns>The entries.</returns>
    /// <exception cref="BusinessRuleValidationException">The project has no such variant: code <see cref="Variants.VariantPlan.ExportVariantNotFoundErrorCode"/>.</exception>
    public VariantContent ContentOf(Guid? variantId)
    {
        var (workBreakdown, riskList, boundaryList, variantPlan) = (LoadedWorkBreakdown, LoadedRiskList, LoadedBoundaryList, LoadedVariantPlan);
        return VariantContent.Of(variantPlan.FindForContent(variantId), variantPlan, workBreakdown, riskList.Risks, boundaryList.Boundaries);
    }

    /// <summary>
    /// Compares names of areas, documents, modules or variants the way the database's unique indexes do: ignoring letter case and character width.
    /// </summary>
    /// <remarks>
    /// The collation of the indexes also ignores case and width, so this check refuses a duplicate before an index could.
    /// Names are already trimmed by their value objects.
    /// </remarks>
    /// <param name="a">The one name.</param>
    /// <param name="b">The other name.</param>
    /// <returns><see langword="true"/> when the database would refuse them together.</returns>
    internal static bool IsSameName(string a, string b)
        => string.Compare(a, b, CultureInfo.InvariantCulture, CompareOptions.IgnoreCase | CompareOptions.IgnoreWidth) == 0;

    /// <summary>
    /// Adds up work items with the settings of the project.
    /// </summary>
    /// <param name="leaves">The items, none of which has children.</param>
    /// <returns>The total.</returns>
    internal EffortTotal TotalOf(IEnumerable<ProjectWorkItem> leaves)
        => EffortTotal.Of(leaves.Select(e => e.Estimate?.ToEffort(EstimationSettings.SpreadDivisor)), EstimationSettings);

    private static BusinessRuleValidationException LimitReachedException()
        => new ErrorBuilder()
            .WithCode(AreaLimitReachedErrorCode)
            .WithMessage($"A project can have at most {MaxAreas} areas.")
            .BuildValidationException();

    private static BusinessRuleValidationException NameTakenException(ProjectAreaName name, string detailKey)
    {
        var message = $"Another area of this project is already called “{name.Value}”.";
        return new ErrorBuilder()
            .WithCode(AreaNameTakenErrorCode)
            .WithMessage(message)
            .WithDetail(detailKey, message)
            .BuildValidationException();
    }

    private static BusinessRuleValidationException LinkNotFoundException(string code, string property, string message)
        => new ErrorBuilder()
            .WithCode(code)
            .WithMessage(message)
            .WithDetail(property, message)
            .BuildValidationException();

    private static void EnsureAreaVersion(ProjectArea area, Guid expectedVersion)
    {
        if (expectedVersion != area.ConcurrencyToken)
        {
            throw new ErrorBuilder()
                .WithCode(AreaChangedErrorCode)
                .WithMessage("Someone changed the area since it was loaded.")
                .BuildConflictException();
        }
    }

    private static void EnsureDocumentVersion(ProjectDocument document, Guid expectedVersion)
    {
        if (expectedVersion != document.ConcurrencyToken)
        {
            throw new ErrorBuilder()
                .WithCode(DocumentChangedErrorCode)
                .WithMessage("Someone changed the document since it was loaded.")
                .BuildConflictException();
        }
    }

    private static void NumberDocuments(IEnumerable<ProjectDocument> ordered)
    {
        var position = 0;
        foreach (var document in ordered)
        {
            position++;
            document.SetPosition(position);
        }
    }

    private void EnsureDocumentNameFree(ProjectDocumentName name, Guid? exceptDocumentId)
    {
        if (LoadedDocuments.Exists(e => e.Id != exceptDocumentId && IsSameName(e.Name.Value, name.Value)))
        {
            throw DocumentNameTakenException();
        }
    }

    private void EnsureAreaNameFree(ProjectAreaName name, Guid? exceptAreaId)
    {
        var taken = _areas.Exists(e => e.Id != exceptAreaId && IsSameName(e.Name.Value, name.Value));
        if (taken)
        {
            throw NameTakenException(name, nameof(ProjectArea.Name));
        }
    }

    private ProjectArea FindArea(Guid areaId)
        => _areas.Find(e => e.Id == areaId) ?? throw new BusinessNotFoundException("The area does not exist.");

    private bool HasDocument(Guid documentId) => LoadedDocuments.Exists(e => e.Id == documentId);

    private bool HasWorkItem(Guid itemId) => LoadedWorkBreakdown.Items.Any(e => e.Id == itemId);

    private bool HasBoundary(Guid boundaryId) => LoadedBoundaryList.Boundaries.Any(e => e.Id == boundaryId);

    private ProjectDocument FindDocument(Guid documentId)
        => LoadedDocuments.Find(e => e.Id == documentId) ?? throw new BusinessNotFoundException("The document does not exist.");

    private void EnsureVersion(Guid expectedVersion)
    {
        if (expectedVersion != ConcurrencyToken)
        {
            throw ChangedException();
        }
    }
}
