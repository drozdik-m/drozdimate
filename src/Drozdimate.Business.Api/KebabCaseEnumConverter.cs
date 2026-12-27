using System.Text.Json;
using System.Text.Json.Serialization;

namespace Drozdimate.Business.Api;

/// <summary>
/// Reads and writes an enum of the API as its kebab-case name. A number or an unknown name is refused, which answers 400.
/// </summary>
/// <remarks>
/// It stands on the enum itself, so answers, the OpenAPI document and the stored answers of repeated requests all agree.
/// </remarks>
/// <typeparam name="TEnum">The enum.</typeparam>
public sealed class KebabCaseEnumConverter<TEnum>() : JsonStringEnumConverter<TEnum>(JsonNamingPolicy.KebabCaseLower, allowIntegerValues: false)
    where TEnum : struct, Enum;
