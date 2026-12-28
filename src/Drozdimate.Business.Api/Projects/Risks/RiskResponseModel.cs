using System.Text.Json.Serialization;
using MartinDrozdik.DDD.Enumerations.Attributes;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// What the team does about a risk. JSON holds the names <c>avoid</c>, <c>reduce</c>, <c>transfer</c> and <c>accept</c>.
/// </summary>
[JsonConverter(typeof(KebabCaseEnumConverter<RiskResponseModel>))]
public enum RiskResponseModel
{
    /// <summary>
    /// It changes the plan so that the risk cannot happen.
    /// </summary>
    [EnumerationName("avoid")]
    Avoid,

    /// <summary>
    /// It makes the risk less likely or less harmful.
    /// </summary>
    [EnumerationName("reduce")]
    Reduce,

    /// <summary>
    /// It lets someone else carry the risk.
    /// </summary>
    [EnumerationName("transfer")]
    Transfer,

    /// <summary>
    /// It does nothing now and lives with the risk if it happens.
    /// </summary>
    [EnumerationName("accept")]
    Accept,
}
