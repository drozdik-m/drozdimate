using Drozdimate.Domain.Projects.Boundaries;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// One valid request per action that changes boundaries, for the rules that hold for all of them.
/// </summary>
/// <remarks>
/// The requests fit <see cref="Samples"/>. A new action belongs in <see cref="Changes"/> and <see cref="Of"/>.
/// </remarks>
internal static class BoundaryActions
{
    /// <summary>
    /// Gets the boundaries the requests expect.
    /// </summary>
    public static TestBoundary[] Samples =>
    [
        new(BoundaryType.Constraint, "A", "Why A", "Brief"),
        new(BoundaryType.Constraint, "B"),
        new(BoundaryType.Assumption, "C"),
    ];

    /// <summary>
    /// Gets the names of the actions.
    /// </summary>
    public static TheoryData<string> Changes => ["add", "text", "description", "source", "place", "type", "duplicate", "delete", "restore", "module"];

    /// <summary>
    /// Builds the request of an action.
    /// </summary>
    /// <param name="action">The name.</param>
    /// <param name="scenario">The scenario with <see cref="Samples"/>.</param>
    /// <returns>The method, the path below <c>/boundaries</c> and the body.</returns>
    public static (HttpMethod Method, string SubPath, object? Body) Of(string action, BoundaryScenario scenario)
    {
        var a = scenario["A"];
        var version = a.ConcurrencyToken;
        return action switch
        {
            "add" => (HttpMethod.Post, string.Empty, new { type = "constraint", texts = new[] { "New", "Newer" } }),
            "text" => (HttpMethod.Put, $"/{a.Id}/text", new { text = "Changed", version }),
            "description" => (HttpMethod.Put, $"/{a.Id}/description", new { description = "Details.", version }),
            "source" => (HttpMethod.Put, $"/{a.Id}/source", new { sourceDocumentId = (Guid?)null, version }),
            "place" => (HttpMethod.Put, $"/{a.Id}/place", new { type = "assumption", afterBoundaryId = scenario["C"].Id }),
            "type" => (HttpMethod.Put, $"/{a.Id}/type", new { type = "exclusion" }),
            "duplicate" => (HttpMethod.Post, $"/{a.Id}/duplicate", null),
            "delete" => (HttpMethod.Delete, $"/{a.Id}", null),
            "restore" => (HttpMethod.Post, "/restore", new
            {
                type = "constraint",
                previousBoundaryIds = new[] { a.Id },
                text = "Restored",
                description = "Why it was there",
                sourceDocumentId = scenario.Document("Brief").Id,
                moduleId = scenario.Module("M1"),
                linkedRiskIds = Array.Empty<Guid>(),
            }),
            "module" => (HttpMethod.Put, $"/{a.Id}/module", new { moduleId = scenario.Module("M1"), version = a.ModuleConcurrencyToken }),
            _ => throw new ArgumentOutOfRangeException(nameof(action), action, "Unknown action."),
        };
    }
}
