using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Domain.Projects.Variants;
using MartinDrozdik.DDD.Testing.Enumerations;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// Every color of a module has its counterpart in the API, and the other way round.
/// </summary>
public class ModuleColorMappingTests : EnumerationStructMappingTests<ModuleColor, ModuleColorModel>;
