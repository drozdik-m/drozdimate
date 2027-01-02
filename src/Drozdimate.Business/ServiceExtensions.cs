using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Api.Projects.Areas;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Business.Api.Projects.Export;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Business.Api.Users;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Options;
using Drozdimate.Business.Pipelines;
using Drozdimate.Business.Projects;
using Drozdimate.Business.Projects.Areas;
using Drozdimate.Business.Projects.Boundaries;
using Drozdimate.Business.Projects.Documents;
using Drozdimate.Business.Projects.Export;
using Drozdimate.Business.Projects.Risks;
using Drozdimate.Business.Projects.Variants;
using Drozdimate.Business.Projects.WorkItems;
using Drozdimate.Business.Seeds.TestProject;
using Drozdimate.Business.Users;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Mediator;
using MartinDrozdik.DDD.Mediator.Pipelines.ExceptionTranslations;
using MartinDrozdik.DDD.Mediator.Pipelines.Integrators;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using MartinDrozdik.DDD.Web.Mediator.Pipelines.Saving;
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
    /// <returns>The same service collection, for chaining.</returns>
    public static IServiceCollection AddBusinessRequests(this IServiceCollection services)
    {
        services.AddBusinessOptions();

        services.AddMediator(config =>
        {
            // Every request is validated first
            var integration = new ValidationPipelineIntegrator();

            // The steps of a command run in the order they are merged here, and the handler last
            var saved = integration
                .Merge<SaveChangesPipelineIntegrator<AppDomainContext>>();

            // Every change of an existing project starts over when it lost against another one, and takes effect once when it has an idempotency key
            var projectChange = integration
                .Merge(new ExceptionTranslationPipelineIntegrator(e => ProjectRaces.IsLost(e) ? ProjectRaces.ToError(e) : null))
                .Merge(new RetryPipelineIntegrator(ProjectRaces.IsLost))
                .Merge<SaveChangesPipelineIntegrator<AppDomainContext>>()
                .Merge<IdempotencyPipelineIntegrator>();

            // Users
            var signIn = integration
                .Merge(new ExceptionTranslationPipelineIntegrator(e => RecordSignInCommandHandler.IsEmailTaken(e) ? RecordSignInCommandHandler.EmailTakenException(e) : null))
                .Merge(new RetryPipelineIntegrator(RecordSignInCommandHandler.IsLostRace))
                .Merge<SaveChangesPipelineIntegrator<AppDomainContext>>();
            config.WithCommand<RecordSignInCommand, Guid, RecordSignInCommandHandler>(signIn);
            config.WithQuery<GetCurrentUserQuery, CurrentUserModel, GetCurrentUserQueryHandler>(integration);
            config.WithQuery<GetAdminSummaryQuery, AdminSummaryModel, GetAdminSummaryQueryHandler>(integration);

            // Projects
            config.WithQuery<GetProjectListQuery, IReadOnlyList<ProjectListModel>, GetProjectListQueryHandler>(integration);
            config.WithQuery<GetProjectQuery, ProjectModel, GetProjectQueryHandler>(integration);
            config.WithQuery<GetProjectExportQuery, ProjectExportModel, GetProjectExportQueryHandler>(integration);
            config.WithCommand<CreateProjectCommand, ProjectModel, CreateProjectCommandHandler>(saved);
            config.WithCommand<RenameProjectCommand, ProjectModel, RenameProjectCommandHandler>(projectChange);
            config.WithCommand<DeleteProjectCommand, DeleteProjectCommandHandler>(projectChange);
            config.WithCommand<UpdateProjectEstimationSettingsCommand, ProjectModel, UpdateProjectEstimationSettingsCommandHandler>(projectChange);
            config.WithCommand<UpdateProjectWarrantyCommand, ProjectModel, UpdateProjectWarrantyCommandHandler>(projectChange);

            // Project areas
            config.WithQuery<GetProjectAreasQuery, ProjectAreasModel, GetProjectAreasQueryHandler>(integration);
            config.WithCommand<SetUpProjectAreasCommand, ProjectAreasModel, SetUpProjectAreasCommandHandler>(projectChange);
            config.WithCommand<AddProjectAreaCommand, ProjectAreasModel, AddProjectAreaCommandHandler>(projectChange);
            config.WithCommand<UpdateProjectAreaCommand, ProjectAreasModel, UpdateProjectAreaCommandHandler>(projectChange);
            config.WithCommand<DeleteProjectAreaCommand, ProjectAreasModel, DeleteProjectAreaCommandHandler>(projectChange);
            config.WithCommand<MoveProjectAreaCommand, ProjectAreasModel, MoveProjectAreaCommandHandler>(projectChange);

            // Project documents
            config.WithQuery<GetProjectDocumentsQuery, ProjectDocumentsModel, GetProjectDocumentsQueryHandler>(integration);
            config.WithQuery<GetProjectDocumentQuery, ProjectDocumentModel, GetProjectDocumentQueryHandler>(integration);
            config.WithCommand<AddProjectDocumentCommand, ProjectDocumentListModel, AddProjectDocumentCommandHandler>(projectChange);
            config.WithCommand<UpdateProjectDocumentCommand, ProjectDocumentListModel, UpdateProjectDocumentCommandHandler>(projectChange);
            config.WithCommand<MarkProjectDocumentCommand, ProjectDocumentListModel, MarkProjectDocumentCommandHandler>(projectChange);
            config.WithCommand<MoveProjectDocumentCommand, ProjectDocumentsModel, MoveProjectDocumentCommandHandler>(projectChange);
            config.WithCommand<DeleteProjectDocumentCommand, ProjectDocumentsModel, DeleteProjectDocumentCommandHandler>(projectChange);

            // Project work items
            config.WithQuery<GetProjectWorkItemsQuery, ProjectWorkItemsModel, GetProjectWorkItemsQueryHandler>(integration);
            config.WithCommand<AddProjectWorkItemCommand, ProjectWorkItemModel, AddProjectWorkItemCommandHandler>(projectChange);
            config.WithCommand<RenameProjectWorkItemCommand, ProjectWorkItemModel, RenameProjectWorkItemCommandHandler>(projectChange);
            config.WithCommand<DescribeProjectWorkItemCommand, ProjectWorkItemModel, DescribeProjectWorkItemCommandHandler>(projectChange);
            config.WithCommand<EstimateProjectWorkItemCommand, ProjectWorkItemModel, EstimateProjectWorkItemCommandHandler>(projectChange);
            config.WithCommand<MoveProjectWorkItemCommand, MovedWorkItemModel, MoveProjectWorkItemCommandHandler>(projectChange);
            config.WithCommand<DuplicateProjectWorkItemCommand, ProjectWorkItemsModel, DuplicateProjectWorkItemCommandHandler>(projectChange);
            config.WithCommand<DeleteProjectWorkItemCommand, DeletedWorkItemsModel, DeleteProjectWorkItemCommandHandler>(projectChange);
            config.WithCommand<RestoreProjectWorkItemsCommand, RestoredWorkItemsModel, RestoreProjectWorkItemsCommandHandler>(projectChange);
            config.WithCommand<AssignProjectWorkItemToModuleCommand, WorkItemModuleChangesModel, AssignProjectWorkItemToModuleCommandHandler>(projectChange);
            config.WithCommand<RestoreProjectWorkItemModulesCommand, WorkItemModuleChangesModel, RestoreProjectWorkItemModulesCommandHandler>(projectChange);

            // Project boundaries
            config.WithQuery<GetProjectBoundariesQuery, ProjectBoundariesModel, GetProjectBoundariesQueryHandler>(integration);
            config.WithCommand<AddProjectBoundariesCommand, ProjectBoundariesModel, AddProjectBoundariesCommandHandler>(projectChange);
            config.WithCommand<ChangeProjectBoundaryTextCommand, ProjectBoundaryModel, ChangeProjectBoundaryTextCommandHandler>(projectChange);
            config.WithCommand<DescribeProjectBoundaryCommand, ProjectBoundaryModel, DescribeProjectBoundaryCommandHandler>(projectChange);
            config.WithCommand<SetProjectBoundarySourceCommand, ProjectBoundaryModel, SetProjectBoundarySourceCommandHandler>(projectChange);
            config.WithCommand<MoveProjectBoundaryCommand, ProjectBoundaryModel, MoveProjectBoundaryCommandHandler>(projectChange);
            config.WithCommand<ChangeProjectBoundaryTypeCommand, ProjectBoundaryModel, ChangeProjectBoundaryTypeCommandHandler>(projectChange);
            config.WithCommand<DuplicateProjectBoundaryCommand, ProjectBoundaryModel, DuplicateProjectBoundaryCommandHandler>(projectChange);
            config.WithCommand<DeleteProjectBoundaryCommand, DeletedProjectBoundaryModel, DeleteProjectBoundaryCommandHandler>(projectChange);
            config.WithCommand<RestoreProjectBoundaryCommand, RestoredProjectBoundaryModel, RestoreProjectBoundaryCommandHandler>(projectChange);
            config.WithCommand<AssignProjectBoundaryToModuleCommand, ProjectBoundaryModel, AssignProjectBoundaryToModuleCommandHandler>(projectChange);

            // Project risks
            config.WithQuery<GetProjectRisksQuery, ProjectRisksModel, GetProjectRisksQueryHandler>(integration);
            config.WithCommand<AddProjectRisksCommand, ProjectRisksModel, AddProjectRisksCommandHandler>(projectChange);
            config.WithCommand<ChangeProjectRiskTextCommand, ProjectRiskModel, ChangeProjectRiskTextCommandHandler>(projectChange);
            config.WithCommand<DescribeProjectRiskCommand, ProjectRiskModel, DescribeProjectRiskCommandHandler>(projectChange);
            config.WithCommand<RateProjectRiskCommand, ProjectRiskModel, RateProjectRiskCommandHandler>(projectChange);
            config.WithCommand<SetProjectRiskImpactMhCommand, ProjectRiskModel, SetProjectRiskImpactMhCommandHandler>(projectChange);
            config.WithCommand<RespondToProjectRiskCommand, ProjectRiskModel, RespondToProjectRiskCommandHandler>(projectChange);
            config.WithCommand<NoteProjectRiskResponseCommand, ProjectRiskModel, NoteProjectRiskResponseCommandHandler>(projectChange);
            config.WithCommand<LinkProjectRiskToWorkItemCommand, ProjectRiskModel, LinkProjectRiskToWorkItemCommandHandler>(projectChange);
            config.WithCommand<LinkProjectRiskToBoundaryCommand, ProjectRiskModel, LinkProjectRiskToBoundaryCommandHandler>(projectChange);
            config.WithCommand<MoveProjectRiskCommand, ProjectRiskModel, MoveProjectRiskCommandHandler>(projectChange);
            config.WithCommand<DuplicateProjectRiskCommand, ProjectRiskModel, DuplicateProjectRiskCommandHandler>(projectChange);
            config.WithCommand<DeleteProjectRiskCommand, DeletedProjectRiskModel, DeleteProjectRiskCommandHandler>(projectChange);
            config.WithCommand<RestoreProjectRiskCommand, RestoredProjectRiskModel, RestoreProjectRiskCommandHandler>(projectChange);
            config.WithCommand<AssignProjectRiskToModuleCommand, ProjectRiskModel, AssignProjectRiskToModuleCommandHandler>(projectChange);

            // Project modules
            config.WithQuery<GetProjectModulesQuery, ProjectModulesModel, GetProjectModulesQueryHandler>(integration);
            config.WithCommand<AddProjectModuleCommand, ProjectModuleModel, AddProjectModuleCommandHandler>(projectChange);
            config.WithCommand<RenameProjectModuleCommand, ProjectModuleModel, RenameProjectModuleCommandHandler>(projectChange);
            config.WithCommand<DescribeProjectModuleCommand, ProjectModuleModel, DescribeProjectModuleCommandHandler>(projectChange);
            config.WithCommand<RecolorProjectModuleCommand, ProjectModuleModel, RecolorProjectModuleCommandHandler>(projectChange);
            config.WithCommand<MoveProjectModuleCommand, ProjectModuleModel, MoveProjectModuleCommandHandler>(projectChange);
            config.WithCommand<DeleteProjectModuleCommand, Guid, DeleteProjectModuleCommandHandler>(projectChange);
            config.WithQuery<GetProjectVariantsQuery, ProjectVariantsModel, GetProjectVariantsQueryHandler>(integration);
            config.WithCommand<AddProjectVariantCommand, ProjectVariantModel, AddProjectVariantCommandHandler>(projectChange);
            config.WithCommand<RenameProjectVariantCommand, ProjectVariantModel, RenameProjectVariantCommandHandler>(projectChange);
            config.WithCommand<IncludeModuleInVariantCommand, ProjectVariantModel, IncludeModuleInVariantCommandHandler>(projectChange);
            config.WithCommand<MoveProjectVariantCommand, ProjectVariantModel, MoveProjectVariantCommandHandler>(projectChange);
            config.WithCommand<DuplicateProjectVariantCommand, ProjectVariantModel, DuplicateProjectVariantCommandHandler>(projectChange);
            config.WithCommand<DeleteProjectVariantCommand, Guid, DeleteProjectVariantCommandHandler>(projectChange);

            // Seeds
            config.WithCommand<SeedTestProjectCommand, ProjectModel, SeedTestProjectCommandHandler>(saved);
        });

        return services;
    }
}
