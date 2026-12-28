using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Adds risks after the last one, all of them or none.
/// </summary>
public class AddProjectRisksRequest
{
    /// <summary>
    /// Gets or sets the statements, in their order. The domain puts each on one line and trims it; it must then hold 1 to <see cref="ProjectRiskLimits.TextMaxLength"/> characters.
    /// </summary>
    public required IReadOnlyList<string> Texts { get; set; } = [];
}

/// <summary>
/// Validates the shape of a <see cref="AddProjectRisksRequest"/>; the domain checks the texts.
/// </summary>
public class AddProjectRisksRequestValidator : AbstractValidator<AddProjectRisksRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="AddProjectRisksRequestValidator"/> class.
    /// </summary>
    public AddProjectRisksRequestValidator()
    {
        RuleFor(x => x.Texts)
            .NotEmpty()
            .Must(texts => texts is null || texts.Count <= ProjectRiskLimits.MaxRisks)
            .WithMessage($"At most {ProjectRiskLimits.MaxRisks} risks can be added at once.");
        RuleForEach(x => x.Texts)
            .NotNull();
    }
}
