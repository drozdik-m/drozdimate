using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Enumerations;
using MartinDrozdik.DDD.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Projects.Documents;

/// <summary>
/// What the document requests share: the mapping between the API contracts and the domain.
/// </summary>
/// <remarks>
/// A document knows only the id of the member who changed it last, so every mapping looks the names up, with one query per answer.
/// </remarks>
internal static class ProjectDocumentMapping
{
    /// <summary>
    /// Maps all documents of a project, without their contents.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <param name="project">The project with its documents loaded.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The model, with the documents in their order.</returns>
    public static async Task<ProjectDocumentsModel> ToModelAsync(AppDomainContext context, Project project, CancellationToken cancellationToken)
    {
        var documents = project.Documents?.ToList() ?? throw new InvalidOperationException("The project was loaded without its documents.");
        var names = await FindNamesAsync(context, documents, cancellationToken);
        return new ProjectDocumentsModel
        {
            Version = project.DocumentsConcurrencyToken,
            Items = [.. documents.Select(e => ToListModel(e, names))],
        };
    }

    /// <summary>
    /// Maps one document with its content.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <param name="document">The document with its content loaded.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The model.</returns>
    public static async Task<ProjectDocumentModel> ToModelAsync(AppDomainContext context, ProjectDocument document, CancellationToken cancellationToken)
    {
        var content = document.Content ?? throw new InvalidOperationException("The document was loaded without its content.");
        var names = await FindNamesAsync(context, [document], cancellationToken);
        return new ProjectDocumentModel
        {
            Id = document.Id,
            Name = document.Name.Value,
            ShortDescription = document.ShortDescription.Value,
            Origin = document.Origin.Value,
            Content = content.Text.Value,
            State = document.State.ToStructEnum<ProjectDocumentStateModel>(),
            Position = document.Position,
            LastChangedAt = document.LastChange.At,
            LastChangedBy = names[document.LastChange.UserId],
            Version = document.ConcurrencyToken,
        };
    }

    /// <summary>
    /// Maps one document without its content.
    /// </summary>
    /// <param name="context">The domain context.</param>
    /// <param name="document">The document.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The model.</returns>
    public static async Task<ProjectDocumentListModel> ToListModelAsync(AppDomainContext context, ProjectDocument document, CancellationToken cancellationToken)
        => ToListModel(document, await FindNamesAsync(context, [document], cancellationToken));

    /// <summary>
    /// Builds the texts of a document from what a person entered.
    /// </summary>
    /// <param name="name">The entered name.</param>
    /// <param name="shortDescription">The entered short description.</param>
    /// <param name="origin">The entered origin.</param>
    /// <param name="content">The entered content.</param>
    /// <returns>The checked texts.</returns>
    /// <exception cref="BusinessRuleValidationException">A text breaks its rule, with the field as the detail key.</exception>
    public static ProjectDocumentDefinition ToDefinition(string name, string shortDescription, string origin, string content) => new(
        ProjectDocumentName.CreateOrThrow(name),
        ProjectDocumentShortDescription.CreateOrThrow(shortDescription),
        ProjectDocumentOrigin.CreateOrThrow(origin),
        ProjectDocumentText.CreateOrThrow(content));

    private static ProjectDocumentListModel ToListModel(ProjectDocument document, Dictionary<Guid, string> names) => new()
    {
        Id = document.Id,
        Name = document.Name.Value,
        ShortDescription = document.ShortDescription.Value,
        Origin = document.Origin.Value,
        State = document.State.ToStructEnum<ProjectDocumentStateModel>(),
        Position = document.Position,
        LastChangedAt = document.LastChange.At,
        LastChangedBy = names[document.LastChange.UserId],
        Version = document.ConcurrencyToken,
    };

    /// <summary>
    /// Reads how to show the people who changed the documents last. A foreign key guarantees that each of them exists.
    /// </summary>
    private static Task<Dictionary<Guid, string>> FindNamesAsync(AppDomainContext context, IEnumerable<ProjectDocument> documents, CancellationToken cancellationToken)
    {
        var userIds = documents.Select(e => e.LastChange.UserId).Distinct().ToList();
        return context.Users
            .AsNoTracking()
            .Where(e => userIds.Contains(e.Id))
            .Select(e => new { e.Id, e.Email, e.DisplayName })
            .ToDictionaryAsync(e => e.Id, e => e.DisplayName?.Value ?? e.Email.Value, cancellationToken);
    }
}
