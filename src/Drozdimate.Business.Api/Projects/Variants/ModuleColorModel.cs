using System.Text.Json.Serialization;
using MartinDrozdik.DDD.Enumerations.Attributes;

namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// The color of a module. JSON holds the names in lower case, such as <c>violet</c>. The browser decides on the shades.
/// </summary>
[JsonConverter(typeof(KebabCaseEnumConverter<ModuleColorModel>))]
public enum ModuleColorModel
{
    /// <summary>
    /// The first color of the choice.
    /// </summary>
    [EnumerationName("violet")]
    Violet,

    /// <summary>
    /// The second color of the choice.
    /// </summary>
    [EnumerationName("indigo")]
    Indigo,

    /// <summary>
    /// The third color of the choice.
    /// </summary>
    [EnumerationName("blue")]
    Blue,

    /// <summary>
    /// The fourth color of the choice.
    /// </summary>
    [EnumerationName("cyan")]
    Cyan,

    /// <summary>
    /// The fifth color of the choice.
    /// </summary>
    [EnumerationName("teal")]
    Teal,

    /// <summary>
    /// The sixth color of the choice.
    /// </summary>
    [EnumerationName("olive")]
    Olive,

    /// <summary>
    /// The seventh color of the choice.
    /// </summary>
    [EnumerationName("orange")]
    Orange,

    /// <summary>
    /// The eighth color of the choice.
    /// </summary>
    [EnumerationName("brown")]
    Brown,

    /// <summary>
    /// The ninth color of the choice.
    /// </summary>
    [EnumerationName("pink")]
    Pink,

    /// <summary>
    /// The tenth color of the choice.
    /// </summary>
    [EnumerationName("gray")]
    Gray,
}
