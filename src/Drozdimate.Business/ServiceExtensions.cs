using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Api.Projects.Areas;
using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Business.Api.Users;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Options;
using Drozdimate.Business.Projects;
using Drozdimate.Business.Projects.Areas;
using Drozdimate.Business.Projects.Documents;
using Drozdimate.Business.Projects.WorkItems;
using Drozdimate.Business.Seeds.TestProject;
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
        services.AddScoped<IdempotencyKeys>();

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
            config.WithCommand<UpdateProjectEstimationSettingsCommand, ProjectModel, UpdateProjectEstimationSettingsCommandHandler>(integration);

            // Project areas
            config.WithQuery<GetProjectAreasQuery, ProjectAreasModel, GetProjectAreasQueryHandler>(integration);
            config.WithCommand<SetUpProjectAreasCommand, ProjectAreasModel, SetUpProjectAreasCommandHandler>(integration);
            config.WithCommand<AddProjectAreaCommand, ProjectAreasModel, AddProjectAreaCommandHandler>(integration);
            config.WithCommand<UpdateProjectAreaCommand, ProjectAreasModel, UpdateProjectAreaCommandHandler>(integration);
            config.WithCommand<DeleteProjectAreaCommand, ProjectAreasModel, DeleteProjectAreaCommandHandler>(integration);
            config.WithCommand<MoveProjectAreaCommand, ProjectAreasModel, MoveProjectAreaCommandHandler>(integration);

            // Project documents
            config.WithQuery<GetProjectDocumentsQuery, ProjectDocumentsModel, GetProjectDocumentsQueryHandler>(integration);
            config.WithQuery<GetProjectDocumentQuery, ProjectDocumentModel, GetProjectDocumentQueryHandler>(integration);
            config.WithQuery<GetProjectContextQuery, ProjectContextModel, GetProjectContextQueryHandler>(integration);
            config.WithCommand<AddProjectDocumentCommand, ProjectDocumentListModel, AddProjectDocumentCommandHandler>(integration);
            config.WithCommand<UpdateProjectDocumentCommand, ProjectDocumentListModel, UpdateProjectDocumentCommandHandler>(integration);
            config.WithCommand<MarkProjectDocumentCommand, ProjectDocumentListModel, MarkProjectDocumentCommandHandler>(integration);
            config.WithCommand<MoveProjectDocumentCommand, ProjectDocumentsModel, MoveProjectDocumentCommandHandler>(integration);
            config.WithCommand<DeleteProjectDocumentCommand, ProjectDocumentsModel, DeleteProjectDocumentCommandHandler>(integration);

            // Project work items
            config.WithQuery<GetProjectWorkItemsQuery, ProjectWorkItemsModel, GetProjectWorkItemsQueryHandler>(integration);
            config.WithCommand<AddProjectWorkItemCommand, ProjectWorkItemModel, AddProjectWorkItemCommandHandler>(integration);
            config.WithCommand<RenameProjectWorkItemCommand, ProjectWorkItemModel, RenameProjectWorkItemCommandHandler>(integration);
            config.WithCommand<DescribeProjectWorkItemCommand, ProjectWorkItemModel, DescribeProjectWorkItemCommandHandler>(integration);
            config.WithCommand<EstimateProjectWorkItemCommand, ProjectWorkItemModel, EstimateProjectWorkItemCommandHandler>(integration);
            config.WithCommand<MoveProjectWorkItemCommand, ProjectWorkItemModel, MoveProjectWorkItemCommandHandler>(integration);
            config.WithCommand<DuplicateProjectWorkItemCommand, ProjectWorkItemsModel, DuplicateProjectWorkItemCommandHandler>(integration);
            config.WithCommand<DeleteProjectWorkItemCommand, DeletedWorkItemsModel, DeleteProjectWorkItemCommandHandler>(integration);
            config.WithCommand<RestoreProjectWorkItemsCommand, RestoredWorkItemsModel, RestoreProjectWorkItemsCommandHandler>(integration);

            // Seeds
            config.WithCommand<SeedTestProjectCommand, ProjectModel, SeedTestProjectCommandHandler>(integration);
        });

        return services;
    }
}
