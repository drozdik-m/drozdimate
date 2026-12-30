namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// The cases of the possible risk range, from the lowest to the highest.
/// </summary>
public enum RiskCaseKind
{
    /// <summary>
    /// No risk happens.
    /// </summary>
    NoneHappens,

    /// <summary>
    /// The average of all outcomes, which is the risk reserve.
    /// </summary>
    OnAverage,

    /// <summary>
    /// Every risk that counts happens.
    /// </summary>
    AllHappen,
}
