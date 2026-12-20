namespace Drozdimate.Business.Api.Users;

/// <summary>
/// Figures for the administration page.
/// </summary>
public class AdminSummaryModel
{
    /// <summary>
    /// Gets how many people have signed in at least once.
    /// </summary>
    public required int UserCount { get; init; }
}
