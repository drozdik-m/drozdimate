using Drozdimate.Business.Api.Projects.Export;
using Drozdimate.Domain.Projects.Summary;
using MartinDrozdik.DDD.Testing.Enumerations;

namespace Drozdimate.Server.Tests.Projects.Export;

/// <summary>
/// Every status of an area share has its counterpart in the API, and the other way round.
/// </summary>
public class ShareStatusMappingTests : EnumerationStructMappingTests<ShareStatus, ShareStatusModel>;
