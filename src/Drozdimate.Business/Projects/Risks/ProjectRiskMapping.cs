using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Domain.Projects.Risks;
using MartinDrozdik.DDD.Enumerations;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Business.Projects.Risks;

/// <summary>
/// What the risk requests share: the mapping between the API contracts and the domain.
/// </summary>
internal static class ProjectRiskMapping
{
    /// <summary>
    /// Maps one risk.
    /// </summary>
    /// <param name="risk">The risk.</param>
    /// <returns>The model.</returns>
    public static ProjectRiskModel ToModel(ProjectRisk risk) => new()
    {
        Id = risk.Id,
        Position = risk.Position,
        Text = risk.Text.Value,
        Description = risk.Description.Value,
        Rating = ToModel(risk.Rating),
        ImpactMh = risk.ImpactMh?.Value,
        Response = ToModel(risk.Response),
        ResponseNote = risk.ResponseNote.Value,
        WorkItemId = risk.WorkItemId,
        BoundaryId = risk.BoundaryId,
        Version = risk.ConcurrencyToken,
        ModuleId = risk.ModuleId,
        ModuleVersion = risk.ModuleConcurrencyToken,
    };

    /// <summary>
    /// Maps several risks.
    /// </summary>
    /// <param name="risks">The risks, in their order.</param>
    /// <returns>The model.</returns>
    public static ProjectRisksModel ToModel(IEnumerable<ProjectRisk> risks) => new() { Items = [.. risks.Select(ToModel)] };

    /// <summary>
    /// Maps the copy of a deleted risk.
    /// </summary>
    /// <param name="deleted">The copy.</param>
    /// <returns>The model the person's browser keeps for the undo.</returns>
    public static DeletedProjectRiskModel ToModel(DeletedRisk deleted) => new()
    {
        PreviousRiskIds = deleted.PreviousRiskIds,
        Text = deleted.Text.Value,
        Description = deleted.Description.Value,
        Rating = ToModel(deleted.Rating),
        ImpactMh = deleted.ImpactMh?.Value,
        Response = ToModel(deleted.Response),
        ResponseNote = deleted.ResponseNote.Value,
        WorkItemId = deleted.WorkItemId,
        BoundaryId = deleted.BoundaryId,
        ModuleId = deleted.ModuleId,
    };

    /// <summary>
    /// Maps the copy the browser sent back.
    /// </summary>
    /// <param name="request">The request of the undo.</param>
    /// <returns>The copy.</returns>
    /// <exception cref="BusinessRuleValidationException">A value breaks its rule.</exception>
    public static DeletedRisk ToDeletedRisk(RestoreProjectRiskRequest request) => new(
        request.PreviousRiskIds,
        RiskText.CreateOrThrow(request.Text),
        RiskDescription.CreateOrThrow(request.Description),
        ToRating(request.Rating),
        ToImpactMh(request.ImpactMh),
        ToResponse(request.Response),
        RiskResponseNote.CreateOrThrow(request.ResponseNote),
        request.WorkItemId,
        request.BoundaryId,
        request.ModuleId);

    /// <summary>
    /// Maps a rating of a request.
    /// </summary>
    /// <param name="rating">The names of the picked cell, or <see langword="null"/>.</param>
    /// <returns>The rating, or <see langword="null"/>.</returns>
    public static RiskRating? ToRating(RiskRatingModel? rating)
        => rating is not null ? RiskRating.Create(RiskLikelihood.FromStructEnum(rating.Likelihood), RiskImpact.FromStructEnum(rating.Impact)) : null;

    /// <summary>
    /// Maps an impact in man-hours of a request.
    /// </summary>
    /// <param name="impactMh">The number, or <see langword="null"/>.</param>
    /// <returns>The impact, or <see langword="null"/>.</returns>
    /// <exception cref="BusinessRuleValidationException">The number breaks its rule.</exception>
    public static RiskImpactMh? ToImpactMh(decimal? impactMh) => impactMh is not null ? RiskImpactMh.CreateOrThrow(impactMh.Value) : null;

    /// <summary>
    /// Maps a response of a request.
    /// </summary>
    /// <param name="response">The name of the response, or <see langword="null"/>.</param>
    /// <returns>The response, or <see langword="null"/>.</returns>
    public static RiskResponse? ToResponse(RiskResponseModel? response) => response is not null ? RiskResponse.FromStructEnum(response.Value) : null;

    private static RiskRatingModel? ToModel(RiskRating? rating) => rating is not null
        ? new RiskRatingModel { Likelihood = rating.Likelihood.ToStructEnum<RiskLikelihoodModel>(), Impact = rating.Impact.ToStructEnum<RiskImpactModel>() }
        : null;

    private static RiskResponseModel? ToModel(RiskResponse? response) => response?.ToStructEnum<RiskResponseModel>();
}
