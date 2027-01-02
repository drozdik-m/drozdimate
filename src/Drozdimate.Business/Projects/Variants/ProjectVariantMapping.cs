using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Variants;
using MartinDrozdik.DDD.Enumerations;

namespace Drozdimate.Business.Projects.Variants;

/// <summary>
/// What the requests about modules, variants and assignments share: the mapping between the API contracts and the domain.
/// </summary>
internal static class ProjectVariantMapping
{
    /// <summary>
    /// Maps one module.
    /// </summary>
    /// <param name="module">The module.</param>
    /// <returns>The model.</returns>
    public static ProjectModuleModel ToModel(ProjectModule module) => new()
    {
        Id = module.Id,
        Position = module.Position,
        Name = module.Name.Value,
        Color = module.Color.ToStructEnum<ModuleColorModel>(),
        Description = module.Description.Value,
        Version = module.ConcurrencyToken,
    };

    /// <summary>
    /// Maps several modules.
    /// </summary>
    /// <param name="modules">The modules, in their order.</param>
    /// <returns>The model.</returns>
    public static ProjectModulesModel ToModel(IEnumerable<ProjectModule> modules) => new() { Items = [.. modules.Select(ToModel)] };

    /// <summary>
    /// Maps one variant.
    /// </summary>
    /// <param name="variant">The variant.</param>
    /// <param name="plan">The modules and variants it belongs to, for the order of the modules.</param>
    /// <returns>The model.</returns>
    public static ProjectVariantModel ToModel(ProjectVariant variant, VariantPlan plan)
    {
        var moduleIds = variant.ModuleIds.ToHashSet();
        return new()
        {
            Id = variant.Id,
            Position = variant.Position,
            Name = variant.Name.Value,
            ModuleIds = [.. plan.Modules.Select(e => e.Id).Where(moduleIds.Contains)],
            Version = variant.ConcurrencyToken,
        };
    }

    /// <summary>
    /// Maps all variants.
    /// </summary>
    /// <param name="plan">The modules and variants.</param>
    /// <returns>The model, in the order of the variants.</returns>
    public static ProjectVariantsModel ToVariantsModel(VariantPlan plan) => new() { Items = [.. plan.Variants.Select(e => ToModel(e, plan))] };

    /// <summary>
    /// Maps the changes of own modules.
    /// </summary>
    /// <param name="changes">The changes.</param>
    /// <returns>The models.</returns>
    public static IReadOnlyList<WorkItemModuleChangeModel> ToModels(IEnumerable<ModuleChange> changes)
        => [.. changes.Select(e => new WorkItemModuleChangeModel { WorkItemId = e.WorkItemId, ModuleId = e.ModuleId, PreviousModuleId = e.PreviousModuleId, ModuleVersion = e.Version })];

    /// <summary>
    /// Gets the modules and variants of a project that were loaded with it.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <returns>The modules and variants.</returns>
    public static VariantPlan PlanOf(Project project)
        => project.VariantPlan ?? throw new InvalidOperationException("The project was loaded without its modules and variants.");
}
