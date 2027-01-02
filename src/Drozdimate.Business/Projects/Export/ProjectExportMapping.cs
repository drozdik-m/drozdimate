using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Business.Api.Projects.Export;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Summary;
using MartinDrozdik.DDD.Enumerations;

namespace Drozdimate.Business.Projects.Export;

/// <summary>
/// The mapping of a project and its summary to what an export can contain.
/// </summary>
internal static class ProjectExportMapping
{
    /// <summary>
    /// Maps a project.
    /// </summary>
    /// <remarks>
    /// The lists are read one after another, so a change of someone else in between can leave a link without its target. It becomes no link.
    /// So does a link to an entry outside the variant.
    /// </remarks>
    /// <param name="project">The project with all its lists loaded.</param>
    /// <param name="summary">Its summary, of a variant or of all work.</param>
    /// <param name="contents">The contents of documents by their ids; empty when nobody asked for them.</param>
    /// <param name="now">The time of the export.</param>
    /// <returns>The model.</returns>
    public static ProjectExportModel ToModel(Project project, ProjectSummary summary, IReadOnlyDictionary<Guid, string> contents, DateTimeOffset now)
    {
        var content = summary.Content;
        var documents = project.Documents?.ToList() ?? throw new InvalidOperationException("The project was loaded without its documents.");
        var itemIds = summary.WorkItems.Select(e => e.Item.Id).ToHashSet();
        var boundaryIds = content.Boundaries.Select(e => e.Id).ToHashSet();
        var documentIds = documents.Select(e => e.Id).ToHashSet();
        var projectEffort = summary.Total.Effort?.Expected;

        return new ProjectExportModel
        {
            ExportedAt = now,
            Name = project.Name.Value,
            Variant = content.Variant is not null ? new ExportVariantModel { Id = content.Variant.Id, Name = content.Variant.Name.Value } : null,
            LeftOutModules = [.. content.LeftOutModules.Select(e => new LeftOutModuleModel { Name = e.Name.Value, Description = e.Description.Value })],
            Warranty = project.Warranty.Value,
            RangeConfidence = project.EstimationSettings.RangeConfidence.Value,
            LeafCount = summary.Total.LeafCount,
            EstimatedLeafCount = summary.Total.EstimatedLeafCount,
            Estimate = ToEstimate(summary),
            RiskRange = ToRiskRange(summary.Risks.Cases),
            AreaShareTotal = project.AreaShareTotal,
            HasCompleteAreaShares = project.HasCompleteAreaShares,
            Areas = [.. summary.Areas.Select(ToModel)],
            WorkItems = [.. summary.WorkItems.Select(ToModel)],
            WidestEstimates = [.. summary.WorkItemsThatStandOut.Select(e => new WidestEstimateModel { WorkItemId = e.Item.Id, Gap = e.Gap, ShareOfProject = e.ShareOfProject })],
            Risks = [.. content.Risks.Select(e => ToModel(e, projectEffort, KnownOrNull(e.WorkItemId, itemIds), KnownOrNull(e.BoundaryId, boundaryIds)))],
            RiskTotals = ToTotals(summary.Risks),
            CostliestRisks = [.. summary.RisksThatStandOut.Select(e => new CostliestRiskModel { RiskId = e.Risk.Id, ShareOfProject = e.ShareOfProject })],
            Todos = [.. summary.Todos.Select(e => new ExportTodoModel { Kind = e.Kind.ToStructEnum<SummaryTodoKindModel>(), Count = e.Count, OutOf = e.OutOf })],
            Boundaries = [.. content.Boundaries.Select(e => ToModel(e, KnownOrNull(e.SourceDocumentId, documentIds)))],
            Documents = [.. documents.Select(e => ToModel(e, contents.GetValueOrDefault(e.Id)))],
        };
    }

    private static Guid? KnownOrNull(Guid? id, HashSet<Guid> knownIds) => id is not null && knownIds.Contains(id.Value) ? id : null;

    private static ExportEstimateModel? ToEstimate(ProjectSummary summary)
    {
        // They are all there or all missing, depending on whether anything is estimated
        if (summary.FinalWithoutWarranty is null || summary.FinalWithWarranty is null || summary.WithoutWarranty is null || summary.Warranty is null || summary.WithWarranty is null)
        {
            return null;
        }

        return new ExportEstimateModel
        {
            FinalWithoutWarranty = ToModel(summary.FinalWithoutWarranty),
            FinalWithWarranty = ToModel(summary.FinalWithWarranty),
            WithoutWarranty = ToModel(summary.WithoutWarranty),
            Warranty = ToModel(summary.Warranty),
            WithWarranty = ToModel(summary.WithWarranty),
        };
    }

    private static RiskRangeModel? ToRiskRange(IReadOnlyList<RiskCase> cases)
    {
        return cases.Count > 0
            ? new RiskRangeModel { NoneHappens = CaseOf(RiskCaseKind.NoneHappens), OnAverage = CaseOf(RiskCaseKind.OnAverage), AllHappen = CaseOf(RiskCaseKind.AllHappen) }
            : null;

        RiskCaseModel CaseOf(RiskCaseKind kind)
        {
            var riskCase = cases.Single(e => e.Kind == kind);
            return new RiskCaseModel { ExtraEffort = riskCase.ExtraEffort, WithoutWarranty = riskCase.WithoutWarranty, WithWarranty = riskCase.WithWarranty };
        }
    }

    private static ExportRiskTotalsModel ToTotals(RiskSummary risks) => new()
    {
        Reserve = risks.Reserve.Effort,
        ReserveShare = risks.ReserveShare,
        LowCount = risks.CountByLevel[RiskLevel.Low],
        MediumCount = risks.CountByLevel[RiskLevel.Medium],
        HighCount = risks.CountByLevel[RiskLevel.High],
        NotRatedCount = risks.Reserve.NotRatedCount,
        WithoutImpactCount = risks.Reserve.WithoutImpactCount,
    };

    private static ExportAreaModel ToModel(AreaSummary area) => new()
    {
        Id = area.Area.Id,
        Name = area.Area.Name.Value,
        TargetShare = area.Area.TargetWorkloadShare.Value,
        LeafCount = area.Total.LeafCount,
        EstimatedLeafCount = area.Total.EstimatedLeafCount,
        Numbers = ToOptionalModel(area.Numbers),
        ActualShare = area.ActualShare,
        Status = area.Status?.ToStructEnum<ShareStatusModel>(),
    };

    private static ExportWorkItemModel ToModel(WorkItemSummary item) => new()
    {
        Id = item.Item.Id,
        AreaId = item.Item.AreaId,
        ParentWorkItemId = item.Item.ParentWorkItemId,
        Level = item.Level,
        IsBranch = item.IsBranch,
        Name = item.Item.Name.Value,
        Description = item.Item.Description.Value,
        LeafCount = item.LeafCount,
        EstimatedLeafCount = item.EstimatedLeafCount,
        Numbers = ToOptionalModel(item.Numbers),
    };

    private static ExportRiskModel ToModel(ProjectRisk risk, double? projectEffort, Guid? workItemId, Guid? boundaryId)
    {
        var effort = risk.EffortIn(projectEffort);
        return new ExportRiskModel
        {
            Id = risk.Id,
            Text = risk.Text.Value,
            Description = risk.Description.Value,
            Rating = risk.Rating is not null
                ? new RiskRatingModel { Likelihood = risk.Rating.Likelihood.ToStructEnum<RiskLikelihoodModel>(), Impact = risk.Rating.Impact.ToStructEnum<RiskImpactModel>() }
                : null,
            Level = risk.Rating?.Level.ToStructEnum<RiskLevelModel>(),
            Impact = effort.Impact,
            IsImpactEntered = risk.ImpactMh is not null,
            Expected = effort.Expected,
            Response = risk.Response?.ToStructEnum<RiskResponseModel>(),
            ResponseNote = risk.ResponseNote.Value,
            WorkItemId = workItemId,
            BoundaryId = boundaryId,
        };
    }

    private static ExportBoundaryModel ToModel(ProjectBoundary boundary, Guid? sourceDocumentId) => new()
    {
        Id = boundary.Id,
        Type = boundary.Type.ToStructEnum<ProjectBoundaryTypeModel>(),
        Text = boundary.Text.Value,
        Description = boundary.Description.Value,
        SourceDocumentId = sourceDocumentId,
    };

    private static ExportDocumentModel ToModel(ProjectDocument document, string? content) => new()
    {
        Id = document.Id,
        Name = document.Name.Value,
        State = document.State.ToStructEnum<ProjectDocumentStateModel>(),
        ShortDescription = document.ShortDescription.Value,
        Origin = document.Origin.Value,
        LastChangedAt = document.LastChange.At,
        Content = content,
    };

    private static FinalNumberModel ToModel(FinalNumber number) => new() { Expected = number.Expected, Low = number.Low, High = number.High };

    private static EffortNumbersModel ToModel(EffortNumbers numbers)
        => new() { Min = numbers.Min, MostLikely = numbers.MostLikely, Max = numbers.Max, Expected = numbers.Expected };

    private static EffortNumbersModel? ToOptionalModel(EffortNumbers? numbers) => numbers is not null ? ToModel(numbers) : null;
}
