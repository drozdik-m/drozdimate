namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// A number to tell the client, in man-hours, with its range at the range confidence of the project.
/// </summary>
/// <param name="Expected">The expected effort.</param>
/// <param name="Low">The low end of the range.</param>
/// <param name="High">The high end of the range.</param>
public sealed record FinalNumber(double Expected, double Low, double High);
