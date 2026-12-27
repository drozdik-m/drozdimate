using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Domain.Projects.Boundaries;
using MartinDrozdik.DDD.Testing.Enumerations;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// Every type of a boundary has its counterpart in the API, and the other way round.
/// </summary>
public class ProjectBoundaryTypeMappingTests : EnumerationStructMappingTests<BoundaryType, ProjectBoundaryTypeModel>;
