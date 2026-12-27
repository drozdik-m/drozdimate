using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// Adds boundaries of one type after its last one, all of them or none.
/// </summary>
public class AddProjectBoundariesRequest
{
    /// <summary>
    /// Gets or sets the type.
    /// </summary>
    public required ProjectBoundaryTypeModel Type { get; set; }

    /// <summary>
    /// Gets or sets the statements, in their order. The domain puts each on one line and trims it; it must then hold 1 to <see cref="ProjectBoundaryLimits.TextMaxLength"/> characters.
    /// </summary>
    public required IReadOnlyList<string> Texts { get; set; } = [];
}

/// <summary>
/// Validates the shape of a <see cref="AddProjectBoundariesRequest"/>; the domain checks the texts.
/// </summary>
public class AddProjectBoundariesRequestValidator : AbstractValidator<AddProjectBoundariesRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="AddProjectBoundariesRequestValidator"/> class.
    /// </summary>
    public AddProjectBoundariesRequestValidator()
    {
        RuleFor(x => x.Type)
            .IsInEnum();
        RuleFor(x => x.Texts)
            .NotEmpty()
            .Must(texts => texts is null || texts.Count <= ProjectBoundaryLimits.MaxBoundaries)
            .WithMessage($"At most {ProjectBoundaryLimits.MaxBoundaries} boundaries can be added at once.");
        RuleForEach(x => x.Texts)
            .NotNull();
    }
}
