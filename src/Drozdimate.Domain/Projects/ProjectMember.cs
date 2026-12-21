using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects;

/// <summary>
/// A user's membership of a project. Every member may open, edit and delete the project.
/// </summary>
/// <remarks>
/// It refers to the user by id only; the Projects module does not navigate into the Users module.
/// Later features attach the member's rights here.
/// </remarks>
public class ProjectMember : IDomainEntity<Guid>
{
    private ProjectMember()
    {
    }

    /// <inheritdoc />
    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the id of the member's user record.
    /// </summary>
    public Guid UserId { get; private set; }

    /// <summary>
    /// Creates a membership; only <see cref="Project"/> adds members, so it can keep its rules.
    /// </summary>
    /// <param name="userId">The member's user record.</param>
    /// <returns>The membership.</returns>
    internal static ProjectMember Create(Guid userId) => new() { UserId = userId };
}
