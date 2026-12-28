namespace Drozdimate.Business.Projects;

/// <summary>
/// The lists of a project that load only on request and that a risk can link to.
/// </summary>
[Flags]
internal enum ProjectLists
{
    /// <summary>
    /// No list.
    /// </summary>
    None = 0,

    /// <summary>
    /// The work breakdown with all work items.
    /// </summary>
    WorkItems = 1,

    /// <summary>
    /// The boundaries.
    /// </summary>
    Boundaries = 2,

    /// <summary>
    /// The documents, without their contents.
    /// </summary>
    Documents = 4,
}
