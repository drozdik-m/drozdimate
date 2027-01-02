using System.Text.Json.Serialization;
using MartinDrozdik.DDD.Enumerations.Attributes;

namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// Something that is missing in an estimate or worth a check. JSON holds the names in kebab case, such as <c>estimate-work-items</c>.
/// </summary>
[JsonConverter(typeof(KebabCaseEnumConverter<SummaryTodoKindModel>))]
public enum SummaryTodoKindModel
{
    /// <summary>
    /// Work items have no estimate.
    /// </summary>
    [EnumerationName("estimate-work-items")]
    EstimateWorkItems,

    /// <summary>
    /// Areas with a target share have no work items.
    /// </summary>
    [EnumerationName("fill-areas")]
    FillAreas,

    /// <summary>
    /// Risks are not rated.
    /// </summary>
    [EnumerationName("rate-risks")]
    RateRisks,

    /// <summary>
    /// The target shares do not total 100 %.
    /// </summary>
    [EnumerationName("complete-shares")]
    CompleteShares,

    /// <summary>
    /// Areas are far off their target.
    /// </summary>
    [EnumerationName("check-areas-far-off")]
    CheckAreasFarOff,

    /// <summary>
    /// Work items stand out by their wide estimates.
    /// </summary>
    [EnumerationName("check-work-items")]
    CheckWorkItems,

    /// <summary>
    /// Risks with the level Medium or High have no response.
    /// </summary>
    [EnumerationName("respond-to-risks")]
    RespondToRisks,

    /// <summary>
    /// The project has no risks.
    /// </summary>
    [EnumerationName("add-risks")]
    AddRisks,

    /// <summary>
    /// Nobody has confirmed the assumptions.
    /// </summary>
    [EnumerationName("confirm-assumptions")]
    ConfirmAssumptions,

    /// <summary>
    /// Boundaries come from an outdated document.
    /// </summary>
    [EnumerationName("check-outdated-sources")]
    CheckOutdatedSources,

    /// <summary>
    /// The project does not say what its price leaves out.
    /// </summary>
    [EnumerationName("add-exclusions")]
    AddExclusions,

    /// <summary>
    /// Modules have no description, which a client reads when a variant leaves them out.
    /// </summary>
    [EnumerationName("describe-modules")]
    DescribeModules,
}
