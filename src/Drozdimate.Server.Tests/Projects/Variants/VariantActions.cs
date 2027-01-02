using System.Net;
using Drozdimate.Domain.Projects;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// One valid request per action that changes modules or the own module of an entry, for the rules that hold for all of them.
/// </summary>
/// <remarks>
/// The requests fit <see cref="CreateAsync"/>. A new action belongs in <see cref="Changes"/> and <see cref="Of"/>.
/// </remarks>
internal static class VariantActions
{
    /// <summary>
    /// Gets the names of the actions.
    /// </summary>
    public static TheoryData<string> Changes =>
    [
        "add-module", "rename-module", "describe-module", "recolor-module", "move-module", "delete-module",
        "add-variant", "rename-variant", "include-module", "move-variant", "duplicate-variant", "delete-variant",
        "assign-work-item", "restore-work-item-modules",
    ];

    /// <summary>
    /// Stores the project the requests expect: the modules M1, M2 and M3, "Draw" and "Storm" with M1, and the variants V1 with M1 and V2 with M1 and M2.
    /// </summary>
    /// <param name="data">The test data that removes the project again.</param>
    /// <param name="arrange">Further changes through the domain, before the project is stored.</param>
    /// <returns>The scenario; the caller disposes it.</returns>
    public static Task<VariantScenario> CreateAsync(ProjectTestData data, Action<Project>? arrange = null) => VariantScenario.CreateAsync(data, ["M1", "M2", "M3"], project =>
    {
        ProjectTestData.Assign(project, "M1", "Draw", "Storm");
        ProjectTestData.AddVariant(project, "V1", "M1");
        ProjectTestData.AddVariant(project, "V2", "M1", "M2");
        arrange?.Invoke(project);
    });

    /// <summary>
    /// Builds the request of an action.
    /// </summary>
    /// <param name="action">The name.</param>
    /// <param name="scenario">The scenario of <see cref="CreateAsync"/>.</param>
    /// <returns>The method, the path below the project and the body.</returns>
    public static (HttpMethod Method, string SubPath, object? Body) Of(string action, VariantScenario scenario)
    {
        var (module, plan) = (scenario["M1"], scenario.WorkItem("Plan"));
        var (modulePath, version) = ($"/modules/{module.Id}", module.ConcurrencyToken);
        var variant = scenario.Variant("V1");
        var variantPath = $"/variants/{variant.Id}";
        return action switch
        {
            "add-module" => (HttpMethod.Post, "/modules", new { name = "New" }),
            "rename-module" => (HttpMethod.Put, $"{modulePath}/name", new { name = "Renamed", version }),
            "describe-module" => (HttpMethod.Put, $"{modulePath}/description", new { description = "Details.", version }),
            "recolor-module" => (HttpMethod.Put, $"{modulePath}/color", new { color = "pink", version }),
            "move-module" => (HttpMethod.Put, $"{modulePath}/place", new { afterModuleId = scenario["M3"].Id }),
            "delete-module" => (HttpMethod.Delete, $"{modulePath}?workItems=1&risks=1&boundaries=0", null),
            "add-variant" => (HttpMethod.Post, "/variants", new { name = "New" }),
            "rename-variant" => (HttpMethod.Put, $"{variantPath}/name", new { name = "Renamed", version = variant.ConcurrencyToken }),
            "include-module" => (HttpMethod.Put, $"{variantPath}/modules/{scenario["M3"].Id}", new { isIncluded = true }),
            "move-variant" => (HttpMethod.Put, $"{variantPath}/place", new { afterVariantId = scenario.Variant("V2").Id }),
            "duplicate-variant" => (HttpMethod.Post, $"{variantPath}/duplicate", null),
            "delete-variant" => (HttpMethod.Delete, variantPath, null),
            "assign-work-item" => (HttpMethod.Put, $"/work-items/{plan.Id}/module", new { moduleId = scenario["M2"].Id, version = plan.ModuleConcurrencyToken }),
            "restore-work-item-modules" => (HttpMethod.Put, $"/work-items/{plan.Id}/module/restore", new { moduleId = scenario["M2"].Id, version = plan.ModuleConcurrencyToken, below = Array.Empty<object>() }),
            _ => throw new ArgumentOutOfRangeException(nameof(action), action, "Unknown action."),
        };
    }

    /// <summary>
    /// Gets the status of a successful answer.
    /// </summary>
    /// <param name="action">The name.</param>
    /// <returns>The status.</returns>
    public static HttpStatusCode SuccessOf(string action) => action.StartsWith("delete-", StringComparison.Ordinal) ? HttpStatusCode.NoContent : HttpStatusCode.OK;
}
