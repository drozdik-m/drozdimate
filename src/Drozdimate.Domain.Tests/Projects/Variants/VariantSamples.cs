using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.WorkItems;

namespace Drozdimate.Domain.Tests.Projects.Variants;

/// <summary>
/// Projects with modules and variants, built through the domain.
/// </summary>
internal static class VariantSamples
{
    /// <summary>
    /// Creates the project of FR-033: the modules "Sign-in", "Profile picture" and "Single sign-on", the variants "Basic user" and "Full user management", the branch "User accounts" with its items, and the risks R1 to R3.
    /// </summary>
    /// <returns>The work items, whose project holds everything else.</returns>
    public static WorkItemTree UserAccounts()
    {
        var tree = new WorkItemTree("User accounts", " Database tables", " Login page", " Logout", " Profile picture", " Single sign-on");
        tree.SetEstimate("Database tables", WorkItemTree.Estimate(8, 12, 16));
        tree.SetEstimate("Login page", WorkItemTree.Estimate(10, 16, 28));
        tree.SetEstimate("Logout", WorkItemTree.Estimate(2, 3, 4));
        tree.SetEstimate("Single sign-on", WorkItemTree.Estimate(12, 20, 40));

        // The estimate of a branch comes from the time before it had children
        tree.SetEstimate("Profile picture", WorkItemTree.Estimate(20, 30, 40));
        foreach (var (name, estimate) in new[] { ("Upload and crop", WorkItemTree.Estimate(10, 14, 24)), ("Image storage", WorkItemTree.Estimate(6, 8, 16)) })
        {
            tree.Project.AddWorkItem(tree.Design, tree["Profile picture"].Id, WorkItemTree.Name(name));
            tree.SetEstimate(name, estimate);
        }

        AddModules(tree.Project, "Sign-in", "Profile picture", "Single sign-on");
        Assign(tree, "Login page", "Sign-in");
        Assign(tree, "Logout", "Sign-in");
        Assign(tree, "Profile picture", "Profile picture");
        Assign(tree, "Single sign-on", "Single sign-on");

        RiskSamples.Add(tree.Project, "R1", "R2", "R3");
        RiskSamples.Rate(tree.Project, "R1", "possible", "major");
        RiskSamples.Rate(tree.Project, "R2", "unlikely", "moderate", impactMh: 20);
        RiskSamples.Rate(tree.Project, "R3", "possible", "minor", impactMh: 10);
        AssignRisk(tree.Project, "R2", "Profile picture");
        RiskSamples.Link(tree, "R3", "Login page");

        AddVariant(tree.Project, "Basic user", "Sign-in");
        AddVariant(tree.Project, "Full user management", "Sign-in", "Profile picture");
        return tree;
    }

    /// <summary>
    /// Creates the tree "A" (A1 (A1a, A1b), A2), "B" with the modules M1 to M3, which no item has.
    /// </summary>
    /// <returns>The tree.</returns>
    public static WorkItemTree TreeWithModules()
    {
        var tree = new WorkItemTree("A", " A1", "  A1a", "  A1b", " A2", "B");
        AddModules(tree.Project, "M1", "M2", "M3");
        return tree;
    }

    /// <summary>
    /// Gets the plan of a project that is loaded with it.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <returns>The plan.</returns>
    public static VariantPlan PlanOf(Project project) => project.VariantPlan ?? throw new InvalidOperationException("The plan is not loaded.");

    /// <summary>
    /// Adds modules.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="names">The names, in their order.</param>
    public static void AddModules(Project project, params string[] names) => Array.ForEach(names, e => project.AddModule(ModuleName.CreateOrThrow(e)));

    /// <summary>
    /// Adds a variant with modules.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="name">The name.</param>
    /// <param name="moduleNames">The names of its modules.</param>
    /// <returns>The variant.</returns>
    public static ProjectVariant AddVariant(Project project, string name, params string[] moduleNames)
    {
        var variant = project.AddVariant(VariantName.CreateOrThrow(name));
        Array.ForEach(moduleNames, e => project.IncludeModule(variant.Id, Module(project, e).Id, isIncluded: true));
        return variant;
    }

    /// <summary>
    /// Finds a module by its name.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="name">The name.</param>
    /// <returns>The module.</returns>
    public static ProjectModule Module(Project project, string name) => PlanOf(project).Modules.Single(e => e.Name.Value == name);

    /// <summary>
    /// Finds a variant by its name.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="name">The name.</param>
    /// <returns>The variant.</returns>
    public static ProjectVariant Variant(Project project, string name) => PlanOf(project).Variants.Single(e => e.Name.Value == name);

    /// <summary>
    /// Assigns a work item, whatever its version.
    /// </summary>
    /// <param name="tree">The work items with their project.</param>
    /// <param name="itemName">The name of the item.</param>
    /// <param name="moduleName">The name of the module, or <see langword="null"/> for none.</param>
    /// <returns>The changes.</returns>
    public static IReadOnlyList<ModuleChange> Assign(WorkItemTree tree, string itemName, string? moduleName)
        => tree.Project.AssignWorkItem(tree[itemName].Id, IdOf(tree.Project, moduleName), tree[itemName].ModuleConcurrencyToken);

    /// <summary>
    /// Assigns a risk, whatever its version.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="text">The text of the risk.</param>
    /// <param name="moduleName">The name of the module, or <see langword="null"/> for none.</param>
    /// <returns>The risk.</returns>
    public static ProjectRisk AssignRisk(Project project, string text, string? moduleName)
    {
        var risk = RiskSamples.Find(project, text);
        return project.AssignRisk(risk.Id, IdOf(project, moduleName), risk.ModuleConcurrencyToken);
    }

    /// <summary>
    /// Assigns a boundary, whatever its version.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="boundary">The boundary.</param>
    /// <param name="moduleName">The name of the module, or <see langword="null"/> for none.</param>
    /// <returns>The assigned boundary.</returns>
    public static ProjectBoundary AssignBoundary(Project project, ProjectBoundary boundary, string? moduleName)
        => project.AssignBoundary(boundary.Id, IdOf(project, moduleName), boundary.ModuleConcurrencyToken);

    /// <summary>
    /// Gets the own modules of all work items as text, such as "A1=M1 B=M2", in the order of the names.
    /// </summary>
    /// <param name="tree">The work items with their project.</param>
    /// <returns>The text; empty without any own module.</returns>
    public static string OwnModules(WorkItemTree tree)
        => string.Join(' ', tree.Breakdown.Items
            .Where(e => e.ModuleId is not null)
            .OrderBy(e => e.Name.Value, StringComparer.Ordinal)
            .Select(e => $"{e.Name.Value}={PlanOf(tree.Project).Modules.Single(module => module.Id == e.ModuleId).Name.Value}"));

    /// <summary>
    /// Gets the id of a module by its name.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="moduleName">The name, or <see langword="null"/>.</param>
    /// <returns>The id, or <see langword="null"/>.</returns>
    public static Guid? IdOf(Project project, string? moduleName) => moduleName is null ? null : Module(project, moduleName).Id;

    /// <summary>
    /// Asserts the names of the modules in their order, and that the positions run from 1 without gaps.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="names">The names, separated by spaces.</param>
    public static void AssertModules(Project project, string names)
    {
        var modules = PlanOf(project).Modules.ToList();
        Assert.Equal(names, string.Join(' ', modules.Select(e => e.Name.Value)));
        Assert.Equal(Enumerable.Range(1, modules.Count), modules.Select(e => e.Position));
    }

    /// <summary>
    /// Asserts the names of the variants in their order, and that the positions run from 1 without gaps.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="names">The names.</param>
    public static void AssertVariants(Project project, params string[] names)
    {
        var variants = PlanOf(project).Variants.ToList();
        Assert.Equal(names, variants.Select(e => e.Name.Value));
        Assert.Equal(Enumerable.Range(1, variants.Count), variants.Select(e => e.Position));
    }

    /// <summary>
    /// Makes a project look as if a query had not included its modules and variants.
    /// </summary>
    /// <param name="project">The project.</param>
    public static void ForgetPlan(Project project) => typeof(Project).GetProperty(nameof(Project.VariantPlan))!.SetValue(project, null);
}
