namespace Drozdimate.Business.Api.Projects.Documents;

/// <summary>
/// All current documents of a project as one text, made to be pasted into an AI assistant.
/// </summary>
public class ProjectContextModel
{
    /// <summary>
    /// Gets the text, as Markdown.
    /// </summary>
    public required string Text { get; init; } = string.Empty;

    /// <summary>
    /// Gets how many documents are in the text.
    /// </summary>
    public required int DocumentCount { get; init; }

    /// <summary>
    /// Gets how many documents were left out because they are outdated.
    /// </summary>
    public required int OutdatedCount { get; init; }
}
