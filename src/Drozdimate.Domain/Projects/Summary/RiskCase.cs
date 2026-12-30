namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// The effort of the project in one case of the possible risk range, in man-hours.
/// </summary>
/// <param name="Kind">The case.</param>
/// <param name="ExtraEffort">What the risks add. The warranty does not grow with it.</param>
/// <param name="WithoutWarranty">The final number without warranty and the extra effort.</param>
/// <param name="WithWarranty">The final number with warranty and the extra effort.</param>
public sealed record RiskCase(RiskCaseKind Kind, double ExtraEffort, double WithoutWarranty, double WithWarranty);
