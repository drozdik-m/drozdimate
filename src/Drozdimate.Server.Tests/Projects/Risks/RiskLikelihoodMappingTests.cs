using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Domain.Projects.Risks;
using MartinDrozdik.DDD.Testing.Enumerations;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// Every likelihood of a risk has its counterpart in the API, and the other way round.
/// </summary>
public class RiskLikelihoodMappingTests : EnumerationStructMappingTests<RiskLikelihood, RiskLikelihoodModel>;
