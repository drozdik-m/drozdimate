using System.Text.Json.Serialization;
using MartinDrozdik.DDD.Enumerations.Attributes;

namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// How close the share of an area is to its target. JSON holds the names <c>on-target</c>, <c>bit-off</c> and <c>far-off</c>.
/// </summary>
[JsonConverter(typeof(KebabCaseEnumConverter<ShareStatusModel>))]
public enum ShareStatusModel
{
    /// <summary>
    /// At most 3 percentage points away.
    /// </summary>
    [EnumerationName("on-target")]
    OnTarget,

    /// <summary>
    /// At most 10 percentage points away.
    /// </summary>
    [EnumerationName("bit-off")]
    BitOff,

    /// <summary>
    /// More than that.
    /// </summary>
    [EnumerationName("far-off")]
    FarOff,
}
