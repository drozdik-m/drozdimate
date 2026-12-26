namespace Drozdimate.Domain.Projects.Estimation;

/// <summary>
/// The effort of several work items together, in man-hours. The numbers are exact; whoever shows them rounds them.
/// </summary>
/// <param name="Expected">The expected effort.</param>
/// <param name="Uncertainty">How far the actual effort may lie from the expected one, as a standard deviation.</param>
/// <param name="Low">The low end of the range at the chosen confidence; never below 0.</param>
/// <param name="High">The high end of the range at the chosen confidence.</param>
public sealed record EffortRange(double Expected, double Uncertainty, double Low, double High);
