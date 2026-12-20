using System.Reflection;

namespace Drozdimate.Server.ApiDocument;

/// <summary>
/// Supports writing the OpenAPI document during the build (<c>Microsoft.Extensions.ApiDescription.Server</c>).
/// </summary>
/// <remarks>
/// The build starts this app under the <c>GetDocument.Insider</c> tool only to read its endpoints.
/// Options are validated at startup, so settings that exist only in a real environment get placeholders here.
/// Nothing connects to the placeholder database or identity provider.
/// </remarks>
public static class OpenApiBuild
{
    /// <summary>
    /// Gets a value indicating whether the app runs only to write the OpenAPI document.
    /// </summary>
    public static bool IsRunning { get; } = Assembly.GetEntryAssembly()?.GetName().Name == "GetDocument.Insider";

    /// <summary>
    /// Gets placeholder values for the settings that startup validation requires.
    /// </summary>
    public static IReadOnlyDictionary<string, string?> PlaceholderSettings { get; } = new Dictionary<string, string?>
    {
        ["App:Database:ConnectionString"] = "Server=build-time-placeholder;Database=None",
        ["App:Authentication:Oidc:Authority"] = "https://build-time-placeholder.invalid/realms/none",
        ["App:Authentication:Oidc:ClientId"] = "build-time-placeholder",
        ["App:Authentication:Oidc:ClientSecret"] = "build-time-placeholder",
    };
}
