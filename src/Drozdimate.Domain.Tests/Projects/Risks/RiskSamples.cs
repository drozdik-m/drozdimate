using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.WorkItems;

namespace Drozdimate.Domain.Tests.Projects.Risks;

/// <summary>
/// Projects with risks, built through the domain, for the tests of risks.
/// </summary>
internal static class RiskSamples
{
    /// <summary>
    /// Creates a project without risks that has the work items "A" (with "A1" below, and "A1a" below that) and "B" in its first area, "C" in its second, and one boundary of each type: "C1", "A1" and "E1".
    /// </summary>
    /// <returns>The work items, whose project holds everything else.</returns>
    public static WorkItemTree EmptyTree()
    {
        var tree = new WorkItemTree("A", " A1", "  A1a", "B");
        tree.AddAll(tree.Build, "C");
        BoundarySamples.Add(tree.Project, BoundaryType.Constraint, "C1");
        BoundarySamples.Add(tree.Project, BoundaryType.Assumption, "A1");
        BoundarySamples.Add(tree.Project, BoundaryType.Exclusion, "E1");
        return tree;
    }

    /// <summary>
    /// Creates the project of <see cref="EmptyTree"/> with the risks R1 to R3, which have only a text.
    /// </summary>
    /// <returns>The work items, whose project holds everything else.</returns>
    public static WorkItemTree TreeWithRisks()
    {
        var tree = EmptyTree();
        Add(tree.Project, "R1", "R2", "R3");
        return tree;
    }

    /// <summary>
    /// Adds risks in one step.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="texts">The texts, in their order.</param>
    /// <returns>The new risks.</returns>
    public static IReadOnlyList<ProjectRisk> Add(Project project, params string[] texts)
        => project.AddRisks([.. texts.Select(RiskText.CreateOrThrow)]);

    /// <summary>
    /// Adds risks until the project has a number of them.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="total">How many the project has afterwards.</param>
    public static void FillUpTo(Project project, int total)
        => Add(project, [.. Enumerable.Range(1, total - ListOf(project).Risks.Count()).Select(e => $"Filler {e}")]);

    /// <summary>
    /// Gives a risk every value it can have: a rating, an impact in man-hours, a response with its note, a description, links to a work item and a boundary, and a new module of its own.
    /// </summary>
    /// <param name="tree">The work items with their project.</param>
    /// <param name="text">The text of the risk.</param>
    /// <param name="itemName">The name of the linked work item.</param>
    /// <param name="boundaryText">The text of the linked boundary.</param>
    /// <returns>The risk.</returns>
    public static ProjectRisk Complete(WorkItemTree tree, string text, string itemName = "A1", string boundaryText = "E1")
    {
        var (project, risk) = (tree.Project, Find(tree.Project, text));
        project.DescribeRisk(risk.Id, RiskDescription.CreateOrThrow("Why"), risk.ConcurrencyToken);
        project.RateRisk(risk.Id, RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Major), risk.ConcurrencyToken);
        project.SetRiskImpactMh(risk.Id, RiskImpactMh.CreateOrThrow(120), risk.ConcurrencyToken);
        project.RespondToRisk(risk.Id, RiskResponse.Reduce, risk.ConcurrencyToken);
        project.NoteRiskResponse(risk.Id, RiskResponseNote.CreateOrThrow("How"), risk.ConcurrencyToken);
        project.LinkRiskToWorkItem(risk.Id, tree[itemName].Id, risk.ConcurrencyToken);
        VariantSamples.AddModules(project, $"Module of {text}");
        VariantSamples.AssignRisk(project, text, $"Module of {text}");
        return project.LinkRiskToBoundary(risk.Id, BoundarySamples.Find(project, boundaryText).Id, risk.ConcurrencyToken);
    }

    /// <summary>
    /// Sets or removes the rating and the impact in man-hours of a risk.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="text">The text of the risk.</param>
    /// <param name="likelihood">The stored name of the likelihood, or <see langword="null"/> for a risk that is not rated.</param>
    /// <param name="impact">The stored name of the impact, or <see langword="null"/> with the likelihood.</param>
    /// <param name="impactMh">The impact in man-hours, or <see langword="null"/> for none.</param>
    /// <returns>The risk.</returns>
    public static ProjectRisk Rate(Project project, string text, string? likelihood, string? impact, decimal? impactMh = null)
    {
        var risk = Find(project, text);
        var rating = likelihood is not null && impact is not null
            ? RiskRating.Create(RiskLikelihood.GetAll().Single(e => e.Name.Key == likelihood), RiskImpact.GetAll().Single(e => e.Name.Key == impact))
            : null;
        project.RateRisk(risk.Id, rating, risk.ConcurrencyToken);
        return project.SetRiskImpactMh(risk.Id, impactMh is not null ? RiskImpactMh.CreateOrThrow(impactMh.Value) : null, risk.ConcurrencyToken);
    }

    /// <summary>
    /// Links a risk to a work item.
    /// </summary>
    /// <param name="tree">The work items with their project.</param>
    /// <param name="text">The text of the risk.</param>
    /// <param name="itemName">The name of the work item.</param>
    /// <returns>The risk.</returns>
    public static ProjectRisk Link(WorkItemTree tree, string text, string itemName)
    {
        var risk = Find(tree.Project, text);
        return tree.Project.LinkRiskToWorkItem(risk.Id, tree[itemName].Id, risk.ConcurrencyToken);
    }

    /// <summary>
    /// Links a risk to a boundary.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="text">The text of the risk.</param>
    /// <param name="boundaryText">The text of the boundary.</param>
    /// <returns>The risk.</returns>
    public static ProjectRisk LinkBoundary(Project project, string text, string boundaryText)
    {
        var risk = Find(project, text);
        return project.LinkRiskToBoundary(risk.Id, BoundarySamples.Find(project, boundaryText).Id, risk.ConcurrencyToken);
    }

    /// <summary>
    /// Gets the list of a project whose risks are loaded.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <returns>The list.</returns>
    public static RiskList ListOf(Project project)
        => project.RiskList ?? throw new InvalidOperationException("The risks are not loaded.");

    /// <summary>
    /// Finds a risk by its text.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="text">The text.</param>
    /// <returns>The risk.</returns>
    public static ProjectRisk Find(Project project, string text) => ListOf(project).Risks.Single(e => e.Text.Value == text);

    /// <summary>
    /// Gets everything a risk says, without its id, place and versions.
    /// </summary>
    /// <param name="risk">The risk.</param>
    /// <returns>The values by the names of their properties.</returns>
    public static Dictionary<string, object?> ContentOf(ProjectRisk risk)
    {
        string[] notContent = [nameof(ProjectRisk.Id), nameof(ProjectRisk.Position), nameof(ProjectRisk.ConcurrencyToken), nameof(ProjectRisk.ModuleConcurrencyToken)];
        return typeof(ProjectRisk).GetProperties().Where(e => !notContent.Contains(e.Name)).ToDictionary(e => e.Name, e => e.GetValue(risk));
    }

    /// <summary>
    /// Asserts the texts in their order, and that the positions run from 1 without gaps.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="texts">The texts, separated by spaces.</param>
    public static void AssertRisks(Project project, string texts)
    {
        var risks = ListOf(project).Risks.ToList();
        Assert.Equal(texts, string.Join(' ', risks.Select(e => e.Text.Value)));
        Assert.Equal(Enumerable.Range(1, risks.Count), risks.Select(e => e.Position));
    }

    /// <summary>
    /// Makes a project look as if a query had not included its risks.
    /// </summary>
    /// <param name="project">The project.</param>
    public static void ForgetRisks(Project project)
        => typeof(Project).GetProperty(nameof(Project.RiskList))!.SetValue(project, null);

    /// <summary>
    /// Makes a project look as if a query had not included its work items.
    /// </summary>
    /// <param name="project">The project.</param>
    public static void ForgetWorkItems(Project project)
        => typeof(Project).GetProperty(nameof(Project.WorkBreakdown))!.SetValue(project, null);
}
