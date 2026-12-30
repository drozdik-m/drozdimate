using Drozdimate.Business.Api.Projects.Export;
using Drozdimate.Domain.Projects.Summary;
using MartinDrozdik.DDD.Testing.Enumerations;

namespace Drozdimate.Server.Tests.Projects.Export;

/// <summary>
/// Every kind of to-do has its counterpart in the API, and the other way round.
/// </summary>
public class SummaryTodoKindMappingTests : EnumerationStructMappingTests<SummaryTodoKind, SummaryTodoKindModel>;
