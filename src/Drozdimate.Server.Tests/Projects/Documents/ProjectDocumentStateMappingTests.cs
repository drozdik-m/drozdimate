using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Domain.Projects.Documents;
using MartinDrozdik.DDD.Testing.Enumerations;

namespace Drozdimate.Server.Tests.Projects.Documents;

/// <summary>
/// Every state of a document has its counterpart in the API, and the other way round.
/// </summary>
public class ProjectDocumentStateMappingTests : EnumerationStructMappingTests<ProjectDocumentState, ProjectDocumentStateModel>;
