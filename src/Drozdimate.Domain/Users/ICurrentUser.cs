namespace Drozdimate.Domain.Users;

/// <summary>
/// The person the current work is done for. It decides which data is visible.
/// </summary>
public interface ICurrentUser
{
    /// <summary>
    /// Gets the id of the person's <see cref="User"/> record, or <see langword="null"/> when nobody is signed in, such as in a recurring task.
    /// </summary>
    Guid? UserId { get; }
}
