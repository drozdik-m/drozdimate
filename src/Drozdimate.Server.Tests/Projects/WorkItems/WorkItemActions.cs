namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// One valid request per action that changes work items, for the rules that hold for all of them.
/// </summary>
/// <remarks>
/// The requests fit <see cref="Items"/>. A new action belongs in <see cref="Changes"/> and <see cref="Of"/>.
/// </remarks>
internal static class WorkItemActions
{
    /// <summary>
    /// Gets the items the requests expect in the Design area.
    /// </summary>
    public static string[] Items => ["A", " A1", "B"];

    /// <summary>
    /// Gets the names of the actions.
    /// </summary>
    public static TheoryData<string> Changes => ["add", "rename", "describe", "estimate", "move", "duplicate", "delete", "restore"];

    /// <summary>
    /// Builds the request of an action.
    /// </summary>
    /// <param name="action">The name.</param>
    /// <param name="scenario">The scenario with <see cref="Items"/>.</param>
    /// <returns>The method, the path below <c>/work-items</c> and the body.</returns>
    public static (HttpMethod Method, string SubPath, object? Body) Of(string action, WorkItemScenario scenario)
    {
        var item = scenario["A"];
        return action switch
        {
            "add" => (HttpMethod.Post, string.Empty, new { areaId = scenario.Design, parentWorkItemId = item.Id, name = "New" }),
            "rename" => (HttpMethod.Put, $"/{item.Id}/name", new { name = "Renamed", version = item.ConcurrencyToken }),
            "describe" => (HttpMethod.Put, $"/{item.Id}/description", new { description = "Details.", version = item.ConcurrencyToken }),
            "estimate" => (HttpMethod.Put, $"/{scenario["B"].Id}/estimate", new { estimate = new { optimistic = 1, mostLikely = 2, pessimistic = 6 }, version = scenario["B"].EstimateConcurrencyToken }),
            "move" => (HttpMethod.Put, $"/{item.Id}/place", new { areaId = scenario.Build, parentWorkItemId = (Guid?)null, afterItemId = (Guid?)null }),
            "duplicate" => (HttpMethod.Post, $"/{item.Id}/duplicate", null),
            "delete" => (HttpMethod.Delete, $"/{item.Id}", null),
            "restore" => (HttpMethod.Post, "/restore", new
            {
                areaId = scenario.Design,
                parentWorkItemId = (Guid?)null,
                previousSiblingIds = new[] { item.Id },
                items = new[] { new { id = Guid.NewGuid(), parentWorkItemId = (Guid?)null, name = "Restored", description = string.Empty, estimate = new { optimistic = 1, mostLikely = 2, pessimistic = 6 }, moduleId = (Guid?)null } },
                riskLinks = Array.Empty<object>(),
            }),
            _ => throw new ArgumentOutOfRangeException(nameof(action), action, "Unknown action."),
        };
    }
}
