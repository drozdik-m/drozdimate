using System.Text.Json.Serialization;
using MartinDrozdik.DDD.Enumerations.Attributes;

namespace Drozdimate.Business.Api.Projects.Documents;

/// <summary>
/// Whether the people of a project can still rely on a document. JSON holds the names <c>current</c> and <c>outdated</c>.
/// </summary>
[JsonConverter(typeof(KebabCaseEnumConverter<ProjectDocumentStateModel>))]
public enum ProjectDocumentStateModel
{
    /// <summary>
    /// The document is valid and part of the context for AI.
    /// </summary>
    [EnumerationName("current")]
    Current,

    /// <summary>
    /// The document is no longer valid. It stays readable and is left out of the context for AI.
    /// </summary>
    [EnumerationName("outdated")]
    Outdated,
}
