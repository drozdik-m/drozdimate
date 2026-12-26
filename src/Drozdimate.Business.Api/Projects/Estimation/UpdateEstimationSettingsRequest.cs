using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Estimation;

/// <summary>
/// Replaces the estimation settings of a project.
/// </summary>
public class UpdateEstimationSettingsRequest
{
    /// <summary>
    /// Gets or sets the correlation, from <see cref="EstimationLimits.CorrelationMin"/> to <see cref="EstimationLimits.CorrelationMax"/> with at most <see cref="EstimationLimits.CorrelationMaxDecimals"/> decimal places.
    /// </summary>
    public required decimal Correlation { get; set; }

    /// <summary>
    /// Gets or sets the spread divisor, from <see cref="EstimationLimits.SpreadDivisorMin"/> to <see cref="EstimationLimits.SpreadDivisorMax"/> with at most <see cref="EstimationLimits.SpreadDivisorMaxDecimals"/> decimal place.
    /// </summary>
    public required decimal SpreadDivisor { get; set; }

    /// <summary>
    /// Gets or sets the range confidence in percent, one of <see cref="EstimationLimits.RangeConfidences"/>.
    /// </summary>
    public required int RangeConfidence { get; set; }

    /// <summary>
    /// Gets or sets the <see cref="EstimationSettingsModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of an <see cref="UpdateEstimationSettingsRequest"/>; the domain checks the numbers and the version.
/// </summary>
/// <remarks>
/// Failures here carry the library's <c>InvalidObject</c> code, so the rules of the numbers are left to the domain, which answers with the codes of <see cref="EstimationErrorCodes"/>.
/// </remarks>
public class UpdateEstimationSettingsRequestValidator : AbstractValidator<UpdateEstimationSettingsRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="UpdateEstimationSettingsRequestValidator"/> class.
    /// </summary>
    public UpdateEstimationSettingsRequestValidator()
    {
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
