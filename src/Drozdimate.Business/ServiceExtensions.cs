using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Api.Projects.Areas;
using Drozdimate.Business.Api.Users;
using Drozdimate.Business.Options;
using Drozdimate.Business.Projects;
using Drozdimate.Business.Projects.Areas;
using Drozdimate.Business.Users;
using MartinDrozdik.DDD.Mediator;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.Extensions.DependencyInjection;

namespace Drozdimate.Business;

/// <summary>
/// Registers the business layer into a host.
/// </summary>
public static class ServiceExtensions
{
    /// <summary>
    /// Registers every command, query and business service, together with the options they read.
    /// </summary>
    /// <param name="services">The service collection of the host.</param>
    /// <param name="filters">Optional extra steps of the validation pipeline every request goes through.</param>
    /// <returns>The same service collection, for chaining.</returns>
    public static IServiceCollection AddBusinessRequests(this IServiceCollection services, Action<ValidationPipelineIntegrator>? filters = null)
    {
        services.AddBusinessOptions();

        services.AddMediator(config =>
        {
            // Every request runs through the same validation pipeline
            var integration = new ValidationPipelineIntegrator();
            filters?.Invoke(integration);

            // Users
            config.WithCommand<RecordSignInCommand, Guid, RecordSignInCommandHandler>(integration);
            config.WithQuery<GetCurrentUserQuery, CurrentUserModel, GetCurrentUserQueryHandler>(integration);
            config.WithQuery<GetAdminSummaryQuery, AdminSummaryModel, GetAdminSummaryQueryHandler>(integration);

            // Projects
            config.WithQuery<GetProjectListQuery, IReadOnlyList<ProjectListModel>, GetProjectListQueryHandler>(integration);
            config.WithQuery<GetProjectQuery, ProjectModel, GetProjectQueryHandler>(integration);
            config.WithCommand<CreateProjectCommand, ProjectModel, CreateProjectCommandHandler>(integration);
            config.WithCommand<RenameProjectCommand, ProjectModel, RenameProjectCommandHandler>(integration);
            config.WithCommand<DeleteProjectCommand, DeleteProjectCommandHandler>(integration);
            config.WithCommand<UpdateProjectDescriptionCommand, ProjectModel, UpdateProjectDescriptionCommandHandler>(integration);

            // Project areas
            config.WithQuery<GetProjectAreasQuery, ProjectAreasModel, GetProjectAreasQueryHandler>(integration);
            config.WithCommand<SetUpProjectAreasCommand, ProjectAreasModel, SetUpProjectAreasCommandHandler>(integration);
            config.WithCommand<AddProjectAreaCommand, ProjectAreasModel, AddProjectAreaCommandHandler>(integration);
            config.WithCommand<UpdateProjectAreaCommand, ProjectAreasModel, UpdateProjectAreaCommandHandler>(integration);
            config.WithCommand<DeleteProjectAreaCommand, ProjectAreasModel, DeleteProjectAreaCommandHandler>(integration);
            config.WithCommand<MoveProjectAreaCommand, ProjectAreasModel, MoveProjectAreaCommandHandler>(integration);
        });

        return services;
    }
}
