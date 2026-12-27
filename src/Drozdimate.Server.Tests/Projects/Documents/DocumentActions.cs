namespace Drozdimate.Server.Tests.Projects.Documents;

/// <summary>
/// One valid request per action on documents, for the rules that hold for all of them.
/// </summary>
/// <remarks>
/// The requests fit <see cref="Documents"/>. A new action belongs in <see cref="Reads"/> or <see cref="Changes"/>, and in <see cref="Of"/>.
/// </remarks>
internal static class DocumentActions
{
    /// <summary>
    /// Gets the names of the documents the requests expect.
    /// </summary>
    public static string[] Documents => ["Brief", "Glossary"];

    /// <summary>
    /// Gets the names of the actions that only read.
    /// </summary>
    public static TheoryData<string> Reads => ["list", "one", "context"];

    /// <summary>
    /// Gets the names of the actions that change data.
    /// </summary>
    public static TheoryData<string> Changes => ["add", "save", "mark", "move", "delete"];

    /// <summary>
    /// Builds the request of an action.
    /// </summary>
    /// <param name="action">The name.</param>
    /// <param name="scenario">The scenario with <see cref="Documents"/>.</param>
    /// <returns>The method, the path below <c>/documents</c> and the body.</returns>
    public static (HttpMethod Method, string SubPath, object? Body) Of(string action, DocumentScenario scenario)
    {
        var document = scenario["Brief"];
        return action switch
        {
            "list" => (HttpMethod.Get, string.Empty, null),
            "one" => (HttpMethod.Get, $"/{document.Id}", null),
            "context" => (HttpMethod.Get, "/context", null),
            "add" => (HttpMethod.Post, string.Empty, DocumentScenario.Texts("New")),
            "save" => (HttpMethod.Put, $"/{document.Id}", DocumentScenario.Save(document.ConcurrencyToken, "Saved")),
            "mark" => (HttpMethod.Put, $"/{document.Id}/state", new { state = "outdated" }),
            "move" => (HttpMethod.Put, $"/{document.Id}/position", new { position = 2, version = scenario.Project.DocumentsConcurrencyToken }),
            "delete" => (HttpMethod.Delete, $"/{document.Id}?version={document.ConcurrencyToken}", null),
            _ => throw new ArgumentOutOfRangeException(nameof(action), action, "Unknown action."),
        };
    }
}
