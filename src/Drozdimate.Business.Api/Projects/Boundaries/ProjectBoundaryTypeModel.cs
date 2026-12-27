using System.Text.Json.Serialization;
using MartinDrozdik.DDD.Enumerations.Attributes;

namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// What a boundary says about the limits of a project. JSON holds the names <c>constraint</c>, <c>assumption</c> and <c>exclusion</c>.
/// </summary>
[JsonConverter(typeof(KebabCaseEnumConverter<ProjectBoundaryTypeModel>))]
public enum ProjectBoundaryTypeModel
{
    /// <summary>
    /// Something given, or requested by the client.
    /// </summary>
    [EnumerationName("constraint")]
    Constraint,

    /// <summary>
    /// Something believed but not confirmed, on which the estimate relies.
    /// </summary>
    [EnumerationName("assumption")]
    Assumption,

    /// <summary>
    /// Something the project will not do.
    /// </summary>
    [EnumerationName("exclusion")]
    Exclusion,
}
