using System.Net;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// The order of deletes, modules and variants that are not loaded, and the checks of the database (R-03 of feature 018, test matrix row "Database").
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class VariantPlanMappingTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Deleting_a_module_with_entries_and_variants_keeps_all_of_them_without_it()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var context = scenario.App.GetScopedService<AppDomainContext>();
        var project = await context.AllProjects()
            .AsSplitQuery()
            .Include(e => e.VariantPlan)
            .Include(e => e.WorkBreakdown)
            .Include(e => e.RiskList)
            .Include(e => e.BoundaryList)
            .SingleAsync(e => e.Id == scenario.Project.Id, TestContext.Current.CancellationToken);
        var moduleId = ProjectTestData.ModuleOf(project, "M1").Id;

        // Act: one save has to clear every reference before it deletes the module
        project.RemoveModule(moduleId, project.CountEntries(moduleId));
        await context.SaveChangesAsync(TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(
            ["M2 1", "M3 2", "V1: M2", "V2:", "A: -", "A1: -", "A2: -", "B: M2", "C: M2", "R1: -", "R2: -", "R3: M2", "E1: -", "E2: M2"],
            await ReadAsync(scenario));
    }

    [Theory]
    [InlineData("A")]
    [InlineData("B")]
    public async Task Deleting_a_branch_or_a_leaf_with_a_module_keeps_the_module(string item)
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var response = await scenario.SendAsync(HttpMethod.Delete, $"/{scenario[item].Id}");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var stored = await ReadAsync(scenario);
        Assert.Equal(["M1 1", "M2 2", "M3 3"], stored.Take(3));
        Assert.DoesNotContain(stored, e => e.StartsWith($"{item}:", StringComparison.Ordinal));
    }

    [Fact]
    public async Task Deleting_an_area_whose_items_have_modules_keeps_the_modules()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var area = scenario.Project.Areas.First();

        // Act
        var response = await ProjectTestData.ClientOf(scenario.App).DeleteAsync(
            $"/api/projects/{scenario.Project.Id}/areas/{area.Id}?version={area.ConcurrencyToken}&workItemCount=4", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(
            ["M1 1", "M2 2", "M3 3", "V1: M1 M2", "V2: M1", "C: M2", "R1: M1", "R2: M1", "R3: M2", "E1: M1", "E2: M2"],
            await ReadAsync(scenario));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Deleting_a_project_deletes_its_modules_and_variants(bool directly)
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var planId = PlanOf(scenario.Project).Id;
        Assert.Equal((1, 3, 2, 3), await CountAsync());

        // Act: through the API, and with one SQL statement, which relies on the cascade of the database alone
        if (directly)
        {
            await ProjectTestData.DeleteWithOneStatementAsync(scenario.App.GetScopedService<AppDomainContext>(), scenario.Project.Id);
        }
        else
        {
            var response = await ProjectTestData.ClientOf(scenario.App).DeleteAsync($"/api/projects/{scenario.Project.Id}", TestContext.Current.CancellationToken);
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        }

        // Assert
        Assert.Null(await ProjectTestData.FindProjectAsync(scenario.App, scenario.Project.Id));
        Assert.Equal((0, 0, 0, 0), await CountAsync());

        async Task<(int Plans, int Modules, int Variants, int Ticks)> CountAsync()
        {
            var context = scenario.App.GetScopedService<AppDomainContext>();
            var variantIds = PlanOf(scenario.Project).Variants.Select(e => e.Id).ToList();
            return (
                await context.Set<VariantPlan>().CountAsync(e => e.Id == planId, TestContext.Current.CancellationToken),
                await context.Set<ProjectModule>().CountAsync(e => EF.Property<Guid>(e, "VariantPlanId") == planId, TestContext.Current.CancellationToken),
                await context.Set<ProjectVariant>().CountAsync(e => EF.Property<Guid>(e, "VariantPlanId") == planId, TestContext.Current.CancellationToken),
                await context.Set<ProjectVariantModule>().CountAsync(e => variantIds.Contains(EF.Property<Guid>(e, "VariantId")), TestContext.Current.CancellationToken));
        }
    }

    [Fact]
    public async Task Every_value_is_read_as_it_was_stored()
    {
        // Arrange: every color, a description of the maximum length and a name that only NVARCHAR holds
        await using var scenario = await CreateAsync(project =>
        {
            ProjectTestData.AddModules(project, "Překlady 要件 🧪", "M5", "M6", "M7", "M8", "M9", "M10");
            var module = ProjectTestData.ModuleOf(project, "M3");
            project.DescribeModule(module.Id, ModuleDescription.CreateOrThrow(new string('d', ModuleDescription.ValueMaxLength)), module.ConcurrencyToken);
        });

        // Act
        var stored = await ProjectTestData.FindProjectWithModulesAsync(scenario.App, scenario.Project.Id);

        // Assert
        Assert.NotNull(stored);
        Assert.Equal(ModuleColor.InOrder, PlanOf(stored).Modules.Select(e => e.Color));
        Assert.Equal(Values(scenario.Project), Values(stored));

        static List<object?> Values(Project project) =>
        [
            PlanOf(project).Id,
            PlanOf(project).ConcurrencyToken,
            .. PlanOf(project).Modules.Select(e => (object)(e.Id, e.Position, e.Name, e.Color, e.Description, e.ConcurrencyToken)),
            .. PlanOf(project).Variants.Select(e => (object)(e.Id, e.Position, e.Name, e.ConcurrencyToken)),
            .. PlanOf(project).Variants.SelectMany(e => e.Modules.OrderBy(module => module.Id).Select(module => (object)(e.Id, module.Id, module.ModuleId))),
            .. project.WorkBreakdown?.Items.OrderBy(e => e.Id).Select(e => (object)(e.Id, e.ModuleId, e.ModuleConcurrencyToken)) ?? [],
            .. project.RiskList?.Risks.Select(e => (object)(e.Id, e.ModuleId, e.ModuleConcurrencyToken)) ?? [],
            .. project.BoundaryList?.Boundaries.Select(e => (object)(e.Id, e.ModuleId, e.ModuleConcurrencyToken)) ?? [],
        ];
    }

    [Fact]
    public async Task Without_an_include_the_plan_is_null_and_a_save_keeps_it()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var before = await ReadAsync(scenario);
        var context = scenario.App.GetScopedService<AppDomainContext>();
        var loaded = await context.AllProjects().AsSplitQuery().SingleAsync(e => e.Id == scenario.Project.Id, TestContext.Current.CancellationToken);

        // Act
        loaded.Rename(ProjectName.CreateOrThrow("Garden 2027"), loaded.ConcurrencyToken);
        await context.SaveChangesAsync(TestContext.Current.CancellationToken);

        // Assert
        Assert.Null(loaded.VariantPlan);
        Assert.Equal(before, await ReadAsync(scenario));
    }

    [Theory]
    [InlineData("ProjectModule", "Position", "0", "CK_ProjectModule_Position")]
    [InlineData("ProjectModule", "Name", "", "CK_ProjectModule_Name")]
    [InlineData("ProjectModule", "Color", "red", "CK_ProjectModule_Color")]
    [InlineData("ProjectModule", "Name", "m2", "UX_ProjectModule_VariantPlanId_Name")]
    [InlineData("ProjectVariant", "Position", "0", "CK_ProjectVariant_Position")]
    [InlineData("ProjectVariant", "Name", "", "CK_ProjectVariant_Name")]
    [InlineData("ProjectVariant", "Name", "v2", "UX_ProjectVariant_VariantPlanId_Name")]
    [InlineData("ProjectVariantModule", "ModuleId", "M1", "UX_ProjectVariantModule_VariantId_ModuleId")]
    [InlineData("ProjectVariantModule", "ModuleId", null, "FK_ProjectVariantModule_ProjectModule_ModuleId")]
    [InlineData("ProjectWorkItem", "ModuleId", null, "FK_ProjectWorkItem_ProjectModule_ModuleId")]
    [InlineData("ProjectRisk", "ModuleId", null, "FK_ProjectRisk_ProjectModule_ModuleId")]
    [InlineData("ProjectBoundary", "ModuleId", null, "FK_ProjectBoundary_ProjectModule_ModuleId")]
    public async Task The_database_refuses_a_wrong_value(string table, string column, string? value, string constraint)
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var (project, plan) = (scenario.Project, PlanOf(scenario.Project));
        var id = table switch
        {
            "ProjectModule" => plan.Modules.First().Id,
            "ProjectVariant" => plan.Variants.First().Id,
            "ProjectVariantModule" => plan.Variants.First().Modules.Single(e => e.ModuleId == ProjectTestData.ModuleOf(project, "M2").Id).Id,
            "ProjectWorkItem" => scenario["B"].Id,
            "ProjectRisk" => project.RiskList?.Risks.First().Id,
            _ => project.BoundaryList?.Boundaries.First().Id,
        };
        object parameter = column switch
        {
            "ModuleId" => value is null ? Guid.CreateVersion7() : ProjectTestData.ModuleOf(project, value).Id,
            "Position" => 0,
            _ => value ?? string.Empty,
        };

        // Act: past the domain, which would refuse it first
#pragma warning disable EF1002 // The names of the table and the column are constants of this test, and the values are parameters
        var exception = await Assert.ThrowsAsync<SqlException>(() => scenario.App.GetScopedService<AppDomainContext>().Database.ExecuteSqlRawAsync(
            $"UPDATE [projects].[{table}] SET [{column}] = {{0}} WHERE [Id] = {{1}}", [parameter, id], TestContext.Current.CancellationToken));
#pragma warning restore EF1002

        // Assert
        Assert.Contains(constraint, exception.Message, StringComparison.Ordinal);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static VariantPlan PlanOf(Project project) => project.VariantPlan ?? throw new InvalidOperationException("Not loaded.");

    /// <summary>
    /// Reads the modules with their positions, the modules of each variant, and the own module of each entry, in a new context.
    /// </summary>
    private static async Task<List<string>> ReadAsync(WorkItemScenario scenario)
    {
        var project = await ProjectTestData.FindProjectWithModulesAsync(scenario.App, scenario.Project.Id);
        Assert.NotNull(project);
        var names = PlanOf(project).Modules.ToDictionary(e => e.Id, e => e.Name.Value);
        return
        [
            .. PlanOf(project).Modules.Select(e => $"{e.Name.Value} {e.Position}"),
            .. PlanOf(project).Variants.Select(e => string.Join(' ', e.ModuleIds.Select(id => names[id]).Order().Prepend($"{e.Name.Value}:"))),
            .. project.WorkBreakdown?.Items.OrderBy(e => e.Name.Value, StringComparer.Ordinal).Select(e => $"{e.Name.Value}: {NameOf(e.ModuleId)}") ?? [],
            .. project.RiskList?.Risks.Select(e => $"{e.Text.Value}: {NameOf(e.ModuleId)}") ?? [],
            .. project.BoundaryList?.Boundaries.Select(e => $"{e.Text.Value}: {NameOf(e.ModuleId)}") ?? [],
        ];

        string NameOf(Guid? moduleId) => moduleId is null ? "-" : names[moduleId.Value];
    }

    /// <summary>
    /// Stores a project in which M1 is at a branch, a leaf below another branch, two risks, a boundary and two variants, M2 at other entries, and M3 nowhere.
    /// </summary>
    private Task<WorkItemScenario> CreateAsync(Action<Project>? arrange = null) => WorkItemScenario.CreateAsync(_data, ["A", " A1", " A2", "B"], ["C"], project =>
    {
        ProjectTestData.AddBoundaries(project, Guid.Empty, new TestBoundary(BoundaryType.Exclusion, "E1"), new TestBoundary(BoundaryType.Exclusion, "E2"));
        ProjectTestData.AddModules(project, "M1", "M2", "M3");

        // R2 has an own module and a link to an item without one
        ProjectTestData.AddRisks(project, new TestRisk("R1"), new TestRisk("R2", WorkItem: "C"), new TestRisk("R3"));
        ProjectTestData.Assign(project, "M1", "A", "R1", "R2", "E1");
        ProjectTestData.Assign(project, "M2", "B", "C", "R3", "E2");
        ProjectTestData.AddVariant(project, "V1", "M1", "M2");
        ProjectTestData.AddVariant(project, "V2", "M1");
        arrange?.Invoke(project);
    });
}
