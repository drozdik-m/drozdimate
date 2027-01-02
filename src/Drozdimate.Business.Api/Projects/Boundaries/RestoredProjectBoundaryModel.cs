namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// The boundary an undo put back.
/// </summary>
public class RestoredProjectBoundaryModel
{
    /// <summary>
    /// Gets the boundary, with a new id.
    /// </summary>
    public required ProjectBoundaryModel Boundary { get; init; }

    /// <summary>
    /// Gets a value indicating whether the boundary returned without its source, because the document no longer exists.
    /// </summary>
    public required bool SourceRemoved { get; init; }

    /// <summary>
    /// Gets a value indicating whether the boundary returned without its own module, because the module no longer exists.
    /// </summary>
    public required bool ModuleRemoved { get; init; }
}
