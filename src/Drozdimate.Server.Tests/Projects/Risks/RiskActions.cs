using Drozdimate.Domain.Projects.Risks;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// One valid request per action that changes risks, for the rules that hold for all of them.
/// </summary>
/// <remarks>
/// The requests fit <see cref="Samples"/>. A new action belongs in <see cref="Changes"/> and <see cref="Of"/>.
/// </remarks>
internal static class RiskActions
{
    /// <summary>
    /// Gets a risk with every value it can have.
    /// </summary>
    public static TestRisk Complete => new("A", "Why A", RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Major), 120.25m, RiskResponse.Reduce, "How", "Draw", "Runs in Azure");

    /// <summary>
    /// Gets the risks the requests expect: <see cref="Complete"/>, and "B" and "C" with only a text.
    /// </summary>
    public static TestRisk[] Samples => [Complete, new("B"), new("C")];

    /// <summary>
    /// Gets the names of the actions.
    /// </summary>
    public static TheoryData<string> Changes =>
    [
        "add", "text", "description", "rating", "impact-mh", "response", "response-note", "work-item", "boundary", "place", "duplicate", "delete", "restore", "module",
    ];

    /// <summary>
    /// Builds the request of an action.
    /// </summary>
    /// <param name="action">The name.</param>
    /// <param name="scenario">The scenario with <see cref="Samples"/>.</param>
    /// <returns>The method, the path below <c>/risks</c> and the body.</returns>
    public static (HttpMethod Method, string SubPath, object? Body) Of(string action, RiskScenario scenario)
    {
        var a = scenario["A"];
        var version = a.ConcurrencyToken;
        return action switch
        {
            "add" => (HttpMethod.Post, string.Empty, new { texts = new[] { "New", "Newer" } }),
            "text" => (HttpMethod.Put, $"/{a.Id}/text", new { text = "Changed", version }),
            "description" => (HttpMethod.Put, $"/{a.Id}/description", new { description = "Details.", version }),
            "rating" => (HttpMethod.Put, $"/{a.Id}/rating", new { rating = new { likelihood = "rare", impact = "minor" }, version }),
            "impact-mh" => (HttpMethod.Put, $"/{a.Id}/impact-mh", new { impactMh = 8, version }),
            "response" => (HttpMethod.Put, $"/{a.Id}/response", new { response = "accept", version }),
            "response-note" => (HttpMethod.Put, $"/{a.Id}/response-note", new { note = "Nothing to do", version }),
            "work-item" => (HttpMethod.Put, $"/{a.Id}/work-item", new { workItemId = scenario.WorkItem("Build"), version }),
            "boundary" => (HttpMethod.Put, $"/{a.Id}/boundary", new { boundaryId = scenario.Boundary("No native app"), version }),
            "place" => (HttpMethod.Put, $"/{a.Id}/place", new { afterRiskId = scenario["C"].Id }),
            "duplicate" => (HttpMethod.Post, $"/{a.Id}/duplicate", null),
            "delete" => (HttpMethod.Delete, $"/{a.Id}", null),
            "restore" => (HttpMethod.Post, "/restore", new
            {
                previousRiskIds = new[] { a.Id },
                text = "Restored",
                description = "Why it was there",
                rating = new { likelihood = "rare", impact = "severe" },
                impactMh = 8,
                response = "accept",
                responseNote = "Nothing to do",
                workItemId = scenario.WorkItem("Build"),
                boundaryId = scenario.Boundary("No native app"),
                moduleId = scenario.Module("M1"),
            }),
            "module" => (HttpMethod.Put, $"/{a.Id}/module", new { moduleId = scenario.Module("M1"), version = a.ModuleConcurrencyToken }),
            _ => throw new ArgumentOutOfRangeException(nameof(action), action, "Unknown action."),
        };
    }
}
