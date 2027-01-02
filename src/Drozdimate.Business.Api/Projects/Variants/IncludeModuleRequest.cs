namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Adds a module to a variant or removes it.
/// </summary>
/// <remarks>
/// It has no version: whoever asks for what is already so has the same result.
/// </remarks>
public class IncludeModuleRequest
{
    /// <summary>
    /// Gets or sets a value indicating whether the variant contains the module afterwards. The property must be present, so a forgotten one cannot remove the module.
    /// </summary>
    public required bool IsIncluded { get; set; }
}
