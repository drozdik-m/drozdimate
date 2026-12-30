namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// Something that is missing or worth a check before the final numbers are sent.
/// </summary>
public class ExportTodoModel
{
    /// <summary>
    /// Gets what it is about.
    /// </summary>
    public required SummaryTodoKindModel Kind { get; init; }

    /// <summary>
    /// Gets how many entries it is about. For <see cref="SummaryTodoKindModel.CompleteShares"/> the total of the target shares in percent.
    /// </summary>
    public required int Count { get; init; }

    /// <summary>
    /// Gets the number of all entries, where the count is a part of them; <see langword="null"/> otherwise.
    /// </summary>
    public required int? OutOf { get; init; }
}
