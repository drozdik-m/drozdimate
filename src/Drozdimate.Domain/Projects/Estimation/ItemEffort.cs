namespace Drozdimate.Domain.Projects.Estimation;

/// <summary>
/// All a total needs to know about one estimated work item, whatever technique the estimate comes from.
/// </summary>
/// <param name="Expected">The expected effort in man-hours.</param>
/// <param name="Uncertainty">How far the actual effort may lie from the expected one, as a standard deviation in man-hours.</param>
public sealed record ItemEffort(double Expected, double Uncertainty);
