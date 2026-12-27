using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Projects;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Mediator.Commands;

namespace Drozdimate.Business.Seeds.TestProject;

/// <summary>
/// Creates a realistic "Test project" with areas and work items, for testing by hand.
/// </summary>
/// <remarks>
/// Every run creates another project of the same name; existing data is never touched.
/// Features that add data to projects extend <see cref="TestProjectContent"/> with their situations (constitution, "Administrator seeds").
/// </remarks>
/// <param name="UserId">The signed-in administrator's record id; they become the only member.</param>
/// <returns>The new project.</returns>
public record SeedTestProjectCommand(Guid UserId) : ICommand<ProjectModel>;

/// <summary>
/// Handles <see cref="SeedTestProjectCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="timeProvider">The clock.</param>
public class SeedTestProjectCommandHandler(AppDomainContext context, TimeProvider timeProvider) : ICommandHandler<SeedTestProjectCommand, ProjectModel>
{
    /// <inheritdoc />
    public async Task<ProjectModel> HandleAsync(SeedTestProjectCommand command, CancellationToken cancellationToken)
    {
        var project = TestProjectSeed.Create(command.UserId, timeProvider.GetUtcNow());

        // One save is one transaction, so either everything is stored or nothing
        context.Projects.Add(project);
        await context.SaveChangesAsync(cancellationToken);

        return ProjectMapping.ToModel(project);
    }
}
