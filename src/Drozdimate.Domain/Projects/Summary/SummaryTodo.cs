namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// Something that is missing or worth a check before the final numbers are sent.
/// </summary>
/// <param name="Kind">What it is about.</param>
/// <param name="Count">How many entries it is about. For <see cref="SummaryTodoKind.CompleteShares"/> the total of the target shares in percent.</param>
/// <param name="OutOf">The number of all entries, where the count is a part of them.</param>
public sealed record SummaryTodo(SummaryTodoKind Kind, int Count, int? OutOf = null);
