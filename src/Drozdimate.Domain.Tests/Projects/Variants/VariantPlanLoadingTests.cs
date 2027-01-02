using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.WorkItems;

namespace Drozdimate.Domain.Tests.Projects.Variants;

/// <summary>
/// A project loaded without its modules and variants, or without a list they need, refuses the work instead of treating what is missing as empty.
/// </summary>
public class VariantPlanLoadingTests
{
    private const string Plan = "plan";
    private const string WorkItems = "work items";
    private const string Risks = "risks";
    private const string Boundaries = "boundaries";

    /// <summary>
    /// Gets every method of <see cref="Project"/> with each list it needs, apart from those covered by the tests of the three lists.
    /// </summary>
    public static TheoryData<string, string> Needs => new()
    {
        { nameof(Project.AddModule), Plan },
        { nameof(Project.RenameModule), Plan },
        { nameof(Project.DescribeModule), Plan },
        { nameof(Project.RecolorModule), Plan },
        { nameof(Project.MoveModule), Plan },
        { nameof(Project.CountEntries), Plan },
        { nameof(Project.CountEntries), WorkItems },
        { nameof(Project.CountEntries), Risks },
        { nameof(Project.CountEntries), Boundaries },
        { nameof(Project.RemoveModule), Plan },
        { nameof(Project.RemoveModule), WorkItems },
        { nameof(Project.RemoveModule), Risks },
        { nameof(Project.RemoveModule), Boundaries },
        { nameof(Project.AddVariant), Plan },
        { nameof(Project.RenameVariant), Plan },
        { nameof(Project.IncludeModule), Plan },
        { nameof(Project.MoveVariant), Plan },
        { nameof(Project.DuplicateVariant), Plan },
        { nameof(Project.RemoveVariant), Plan },
        { nameof(Project.AssignWorkItem), Plan },
        { nameof(Project.AssignWorkItem), WorkItems },
        { nameof(Project.RestoreWorkItemModules), Plan },
        { nameof(Project.RestoreWorkItemModules), WorkItems },
        { nameof(Project.AssignRisk), Plan },
        { nameof(Project.AssignRisk), WorkItems },
        { nameof(Project.AssignRisk), Risks },
        { nameof(Project.AssignBoundary), Plan },
        { nameof(Project.AssignBoundary), Boundaries },
        { nameof(Project.RestoreWorkItems), Plan },
        { nameof(Project.RestoreRisk), Plan },
        { nameof(Project.RestoreBoundary), Plan },
    };

    [Fact]
    public void A_new_project_has_an_empty_plan()
    {
        // Act
        var plan = VariantSamples.PlanOf(new WorkItemTree().Project);

        // Assert
        Assert.Empty(plan.Modules);
        Assert.Empty(plan.Variants);
        Assert.NotEqual(Guid.Empty, plan.Id);
        Assert.NotEqual(Guid.Empty, plan.ConcurrencyToken);
    }

    [Theory]
    [MemberData(nameof(Needs))]
    public void Without_the_list_the_method_throws(string method, string missing)
    {
        // Arrange
        var tree = VariantSamples.UserAccounts();
        BoundarySamples.Add(tree.Project, BoundaryType.Exclusion, "E1");
        var act = Call(tree, method);
        switch (missing)
        {
            case Plan:
                VariantSamples.ForgetPlan(tree.Project);
                break;
            case WorkItems:
                RiskSamples.ForgetWorkItems(tree.Project);
                break;
            case Risks:
                RiskSamples.ForgetRisks(tree.Project);
                break;
            default:
                BoundarySamples.ForgetBoundaries(tree.Project);
                break;
        }

        // Act & Assert
        Assert.Throws<InvalidOperationException>(act);
    }

    private static Action Call(WorkItemTree tree, string method)
    {
        var project = tree.Project;
        var (module, variant, item) = (VariantSamples.Module(project, "Sign-in"), VariantSamples.Variant(project, "Basic user"), tree["Login page"]);
        var (risk, boundary) = (RiskSamples.Find(project, "R1"), BoundarySamples.Find(project, "E1"));
        return method switch
        {
            nameof(Project.AddModule) => () => VariantSamples.AddModules(project, "New"),
            nameof(Project.RenameModule) => () => project.RenameModule(module.Id, ModuleName.CreateOrThrow("New"), module.ConcurrencyToken),
            nameof(Project.DescribeModule) => () => project.DescribeModule(module.Id, ModuleDescription.Empty, module.ConcurrencyToken),
            nameof(Project.RecolorModule) => () => project.RecolorModule(module.Id, ModuleColor.Gray, module.ConcurrencyToken),
            nameof(Project.MoveModule) => () => project.MoveModule(module.Id, null),
            nameof(Project.CountEntries) => () => project.CountEntries(module.Id),
            nameof(Project.RemoveModule) => () => project.RemoveModule(module.Id, new ModuleEntryCounts(9, 9, 9)),
            nameof(Project.AddVariant) => () => project.AddVariant(VariantName.CreateOrThrow("New")),
            nameof(Project.RenameVariant) => () => project.RenameVariant(variant.Id, VariantName.CreateOrThrow("New"), variant.ConcurrencyToken),
            nameof(Project.IncludeModule) => () => project.IncludeModule(variant.Id, module.Id, isIncluded: false),
            nameof(Project.MoveVariant) => () => project.MoveVariant(variant.Id, null),
            nameof(Project.DuplicateVariant) => () => project.DuplicateVariant(variant.Id),
            nameof(Project.RemoveVariant) => () => project.RemoveVariant(variant.Id),
            nameof(Project.AssignWorkItem) => () => project.AssignWorkItem(item.Id, null, item.ModuleConcurrencyToken),
            nameof(Project.RestoreWorkItemModules) => () => project.RestoreWorkItemModules(item.Id, null, item.ModuleConcurrencyToken, []),
            nameof(Project.AssignRisk) => () => project.AssignRisk(risk.Id, module.Id, risk.ModuleConcurrencyToken),
            nameof(Project.AssignBoundary) => () => project.AssignBoundary(boundary.Id, module.Id, boundary.ModuleConcurrencyToken),
            nameof(Project.RestoreWorkItems) => Restore(project.RemoveWorkItem(item.Id), project.RestoreWorkItems),
            nameof(Project.RestoreRisk) => Restore(project.RemoveRisk(risk.Id), project.RestoreRisk),
            nameof(Project.RestoreBoundary) => Restore(project.RemoveBoundary(boundary.Id), project.RestoreBoundary),
            _ => throw new ArgumentOutOfRangeException(nameof(method), method, "Unknown method."),
        };

        static Action Restore<TDeleted, TRestored>(TDeleted deleted, Func<TDeleted, TRestored> restore) => () => restore(deleted);
    }
}
