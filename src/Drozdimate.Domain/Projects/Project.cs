using MartinDrozdik.DDD.Errors;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Extensions;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects;

/// <summary>
/// A named piece of work with a Markdown description, shared by its members.
/// </summary>
/// <remarks>
/// A project always has at least one member and never the same user twice.
/// Every change regenerates <see cref="ConcurrencyToken"/>. An edit names the token it started from, so a member editing an old version gets an error instead of overwriting another member's save.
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

    private readonly List<ProjectMember> _members = [];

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
    /// Gets the project's description; empty for a new project.
    /// </summary>
    public ProjectDescription Description { get; private set; } = ProjectDescription.Empty;

    /// <summary>
    /// Gets the users who may open, edit and delete the project. Never empty.
    /// </summary>
    public IReadOnlyList<ProjectMember> Members => _members;

    /// <summary>
    /// Gets the version of the project's content, regenerated on every change.
    /// </summary>
    public Guid ConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Creates a project with an empty description whose only member is its creator.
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

        var project = new Project { Name = name };
        project._members.Add(ProjectMember.Create(creatorUserId));
        return project;
    }

    /// <summary>
    /// The error for a save based on an older version of the project.
    /// </summary>
    /// <remarks>
    /// The domain throws it when the version a person sent is not the current one. The business layer throws it too
    /// when the database finds that someone else saved in between (a concurrency conflict on save).
    /// The web layer answers it with 409 Conflict.
    /// </remarks>
    /// <param name="cause">The database's concurrency exception, when the conflict was found on save.</param>
    /// <returns>The exception, with code <see cref="ChangedErrorCode"/>.</returns>
    public static BusinessConflictException ChangedException(Exception? cause = null)
    {
        var builder = new ErrorBuilder()
            .WithCode(ChangedErrorCode)
            .WithMessage("Someone changed the project since it was loaded.");
        if (cause is not null)
        {
            builder.WithCause(cause);
        }

        return builder.BuildConflictException();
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
    /// Replaces the description.
    /// </summary>
    /// <param name="description">The new description.</param>
    /// <param name="expectedVersion">The <see cref="ConcurrencyToken"/> the person saw when they started editing.</param>
    /// <exception cref="BusinessConflictException">The project changed since that version: code <see cref="ChangedErrorCode"/>.</exception>
    public void UpdateDescription(ProjectDescription description, Guid expectedVersion)
    {
        ArgumentNullException.ThrowIfNull(description);
        EnsureVersion(expectedVersion);

        Description = description;
        ConcurrencyToken = Guid.CreateVersion7();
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

    private void EnsureVersion(Guid expectedVersion)
    {
        if (expectedVersion != ConcurrencyToken)
        {
            throw ChangedException();
        }
    }
}
