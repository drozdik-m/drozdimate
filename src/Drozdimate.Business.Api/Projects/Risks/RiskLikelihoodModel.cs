using System.Text.Json.Serialization;
using MartinDrozdik.DDD.Enumerations.Attributes;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// How probable it is that a risk happens during the project. JSON holds the names <c>rare</c>, <c>unlikely</c>, <c>possible</c> and <c>likely</c>.
/// </summary>
[JsonConverter(typeof(KebabCaseEnumConverter<RiskLikelihoodModel>))]
public enum RiskLikelihoodModel
{
    /// <summary>
    /// It has happened somewhere, but nobody expects it here.
    /// </summary>
    [EnumerationName("rare")]
    Rare,

    /// <summary>
    /// It happens in one of five projects like this one.
    /// </summary>
    [EnumerationName("unlikely")]
    Unlikely,

    /// <summary>
    /// It is almost as likely as not.
    /// </summary>
    [EnumerationName("possible")]
    Possible,

    /// <summary>
    /// It would be a surprise if it did not happen.
    /// </summary>
    [EnumerationName("likely")]
    Likely,
}
