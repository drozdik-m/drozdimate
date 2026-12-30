using System.Globalization;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Summary;
using Drozdimate.Domain.Tests.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.WorkItems;

namespace Drozdimate.Domain.Tests.Projects.Summary;

/// <summary>
/// Projects for the tests of the summary, built through the domain.
/// </summary>
internal static class SummarySamples
{
    /// <summary>
    /// Creates a project with areas called "Area 1", "Area 2" and so on, without work items.
    /// </summary>
    /// <param name="targets">The target share of each area in percent.</param>
    /// <returns>The project.</returns>
    public static Project ProjectWith(params int[] targets)
    {
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), Guid.CreateVersion7());
        if (targets.Length > 0)
        {
            project.SetUpAreas(
                [.. targets.Select((e, i) => new ProjectAreaDefinition(ProjectAreaName.CreateOrThrow($"Area {i + 1}"), ProjectAreaDescription.Empty, WorkloadShare.CreateOrThrow(e)))]);
        }

        return project;
    }

    /// <summary>
    /// Creates a project with one area that has one item of exactly 1000 MH, so its range has no width.
    /// </summary>
    /// <returns>The project.</returns>
    public static Project ProjectOf1000()
    {
        var project = ProjectWith(100);
        AddItem(project, 1, "Everything", 1000, 1000, 1000);
        return project;
    }

    /// <summary>
    /// Adds an estimated item to an area.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="area">The number of the area, from 1.</param>
    /// <param name="name">The name of the item.</param>
    /// <param name="optimistic">The optimistic effort.</param>
    /// <param name="mostLikely">The most likely effort.</param>
    /// <param name="pessimistic">The pessimistic effort.</param>
    public static void AddItem(Project project, int area, string name, decimal optimistic, decimal mostLikely, decimal pessimistic)
    {
        var item = AddItem(project, area, name);
        project.EstimateWorkItem(item, WorkItemTree.Estimate(optimistic, mostLikely, pessimistic), VersionOfEstimate(project, item));
    }

    /// <summary>
    /// Adds an item without an estimate to an area.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="area">The number of the area, from 1.</param>
    /// <param name="name">The name of the item.</param>
    /// <returns>The id of the item.</returns>
    public static Guid AddItem(Project project, int area, string name)
        => project.AddWorkItem(project.Areas.ElementAt(area - 1).Id, null, WorkItemTree.Name(name)).Id;

    /// <summary>
    /// Adds a risk with its rating.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="text">The text.</param>
    /// <param name="likelihood">The stored name of the likelihood, or <see langword="null"/> for a risk that is not rated.</param>
    /// <param name="impact">The stored name of the impact, or <see langword="null"/> with the likelihood.</param>
    /// <param name="impactMh">The impact in man-hours, or <see langword="null"/> for none.</param>
    /// <returns>The risk.</returns>
    public static ProjectRisk AddRisk(Project project, string text, string? likelihood = null, string? impact = null, decimal? impactMh = null)
    {
        RiskSamples.Add(project, text);
        return RiskSamples.Rate(project, text, likelihood, impact, impactMh);
    }

    /// <summary>
    /// Makes a project have nothing left to do: one estimated item, a rated risk with a response, and an exclusion.
    /// </summary>
    /// <returns>The project.</returns>
    public static Project FinishedProject()
    {
        var project = ProjectOf1000();
        var risk = AddRisk(project, "R1", "possible", "major");
        project.RespondToRisk(risk.Id, RiskResponse.Reduce, risk.ConcurrencyToken);
        BoundarySamples.Add(project, BoundaryType.Exclusion, "E1");
        return project;
    }

    /// <summary>
    /// Turns a number of a theory into man-hours. An attribute cannot hold a <see cref="decimal"/>, and a plain cast keeps digits that nobody wrote.
    /// </summary>
    /// <param name="value">The number, with at most 2 decimals.</param>
    /// <returns>The man-hours.</returns>
    public static decimal Mh(double value) => decimal.Round((decimal)value, 2);

    /// <summary>
    /// Writes a number as people read it, with one decimal.
    /// </summary>
    /// <param name="value">The number.</param>
    /// <returns>The text; "none" without a number.</returns>
    public static string Shown(double? value) => value is not null ? Math.Round(value.Value, 1, MidpointRounding.AwayFromZero).ToString("0.0", CultureInfo.InvariantCulture) : "none";

    /// <summary>
    /// Writes a final number as people read it.
    /// </summary>
    /// <param name="number">The number.</param>
    /// <returns>The text.</returns>
    public static string Shown(FinalNumber? number) => number is not null ? $"{Shown(number.Expected)}: {Shown(number.Low)} to {Shown(number.High)}" : "none";

    private static Guid VersionOfEstimate(Project project, Guid itemId)
        => (project.WorkBreakdown ?? throw new InvalidOperationException("Not loaded.")).Items.Single(e => e.Id == itemId).EstimateConcurrencyToken;
}
