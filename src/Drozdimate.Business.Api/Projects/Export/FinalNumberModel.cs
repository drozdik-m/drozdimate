namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// A number to tell the client, in man-hours, with its range at the range confidence of the project.
/// </summary>
public class FinalNumberModel
{
    /// <summary>
    /// Gets the expected effort.
    /// </summary>
    public required double Expected { get; init; }

    /// <summary>
    /// Gets the low end of the range.
    /// </summary>
    public required double Low { get; init; }

    /// <summary>
    /// Gets the high end of the range.
    /// </summary>
    public required double High { get; init; }
}
