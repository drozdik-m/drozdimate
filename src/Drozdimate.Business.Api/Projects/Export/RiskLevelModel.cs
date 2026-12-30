using System.Text.Json.Serialization;
using MartinDrozdik.DDD.Enumerations.Attributes;

namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// How much a rated risk deserves attention. JSON holds the names <c>low</c>, <c>medium</c> and <c>high</c>.
/// </summary>
[JsonConverter(typeof(KebabCaseEnumConverter<RiskLevelModel>))]
public enum RiskLevelModel
{
    /// <summary>
    /// Keep it on the list.
    /// </summary>
    [EnumerationName("low")]
    Low,

    /// <summary>
    /// Decide on a response.
    /// </summary>
    [EnumerationName("medium")]
    Medium,

    /// <summary>
    /// Decide on a response before promising a price or a date.
    /// </summary>
    [EnumerationName("high")]
    High,
}
