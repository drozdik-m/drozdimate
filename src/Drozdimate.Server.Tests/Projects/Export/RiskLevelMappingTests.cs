using Drozdimate.Business.Api.Projects.Export;
using Drozdimate.Domain.Projects.Risks;
using MartinDrozdik.DDD.Testing.Enumerations;

namespace Drozdimate.Server.Tests.Projects.Export;

/// <summary>
/// Every level of a risk has its counterpart in the API, and the other way round.
/// </summary>
public class RiskLevelMappingTests : EnumerationStructMappingTests<RiskLevel, RiskLevelModel>;
