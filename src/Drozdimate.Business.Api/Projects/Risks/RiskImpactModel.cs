using System.Text.Json.Serialization;
using MartinDrozdik.DDD.Enumerations.Attributes;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// How much extra effort a risk costs if it happens, as a share of the project. JSON holds the names <c>minor</c>, <c>moderate</c>, <c>major</c> and <c>severe</c>.
/// </summary>
[JsonConverter(typeof(KebabCaseEnumConverter<RiskImpactModel>))]
public enum RiskImpactModel
{
    /// <summary>
    /// It is lost in the noise.
    /// </summary>
    [EnumerationName("minor")]
    Minor,

    /// <summary>
    /// It is noticeable, and some work has to be moved.
    /// </summary>
    [EnumerationName("moderate")]
    Moderate,

    /// <summary>
    /// The plan or the budget has to be agreed again.
    /// </summary>
    [EnumerationName("major")]
    Major,

    /// <summary>
    /// The project itself is in question.
    /// </summary>
    [EnumerationName("severe")]
    Severe,
}
