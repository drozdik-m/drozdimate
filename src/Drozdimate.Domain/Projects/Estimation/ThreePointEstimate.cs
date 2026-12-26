using System.Globalization;
using MartinDrozdik.DDD.Errors;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Extensions;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Estimation;

/// <summary>
/// The three numbers a person enters for a piece of work, as in the PERT technique.
/// </summary>
/// <remarks>
/// They exist only together, so an estimate is never stored in parts.
/// The order is optimistic, pessimistic, most likely everywhere: the person first thinks about the range and then picks a value in it.
/// </remarks>
public sealed class ThreePointEstimate : ValueObject
{
    /// <summary>
    /// The code of a pessimistic effort below the optimistic one.
    /// </summary>
    public const string PessimisticBelowOptimisticErrorCode = "EstimatePessimisticBelowOptimistic";

    /// <summary>
    /// The code of a most likely effort outside the range of the other two.
    /// </summary>
    public const string MostLikelyOutsideRangeErrorCode = "EstimateMostLikelyOutsideRange";

    private ThreePointEstimate(ManHours optimistic, ManHours pessimistic, ManHours mostLikely)
    {
        Optimistic = optimistic;
        Pessimistic = pessimistic;
        MostLikely = mostLikely;
    }

    /// <summary>
    /// Gets the effort if everything goes well.
    /// </summary>
    public ManHours Optimistic { get; }

    /// <summary>
    /// Gets the effort if most things go wrong, short of a disaster.
    /// </summary>
    public ManHours Pessimistic { get; }

    /// <summary>
    /// Gets the effort the person considers the most probable.
    /// </summary>
    public ManHours MostLikely { get; }

    /// <summary>
    /// Creates an estimate.
    /// </summary>
    /// <param name="optimistic">The effort if everything goes well.</param>
    /// <param name="pessimistic">The effort if most things go wrong.</param>
    /// <param name="mostLikely">The most probable effort.</param>
    /// <returns>The estimate.</returns>
    /// <exception cref="BusinessRuleValidationException">
    /// The pessimistic effort is below the optimistic one (<see cref="PessimisticBelowOptimisticErrorCode"/>),
    /// or the most likely effort is not between them (<see cref="MostLikelyOutsideRangeErrorCode"/>).
    /// </exception>
    public static ThreePointEstimate Create(ManHours optimistic, ManHours pessimistic, ManHours mostLikely)
    {
        ArgumentNullException.ThrowIfNull(optimistic);
        ArgumentNullException.ThrowIfNull(pessimistic);
        ArgumentNullException.ThrowIfNull(mostLikely);

        // The range comes first: without a valid one, no most likely effort could be right
        if (pessimistic < optimistic)
        {
            throw RuleException(PessimisticBelowOptimisticErrorCode, nameof(Pessimistic), "The pessimistic effort cannot be below the optimistic one.");
        }

        if (mostLikely < optimistic || mostLikely > pessimistic)
        {
            var message = string.Create(CultureInfo.InvariantCulture, $"The most likely effort must be between {optimistic.Value:0.##} and {pessimistic.Value:0.##}.");
            throw RuleException(MostLikelyOutsideRangeErrorCode, nameof(MostLikely), message);
        }

        return new ThreePointEstimate(optimistic, pessimistic, mostLikely);
    }

    /// <summary>
    /// Calculates what totals need to know about the work.
    /// </summary>
    /// <param name="spreadDivisor">How reliably the actual effort lands between the optimistic and the pessimistic one.</param>
    /// <returns>The expected effort by the PERT formula, and its uncertainty.</returns>
    public ItemEffort ToEffort(SpreadDivisor spreadDivisor)
    {
        ArgumentNullException.ThrowIfNull(spreadDivisor);

        var (optimistic, pessimistic, mostLikely) = ((double)Optimistic.Value, (double)Pessimistic.Value, (double)MostLikely.Value);
        return new ItemEffort(
            Expected: (optimistic + (4 * mostLikely) + pessimistic) / 6,
            Uncertainty: (pessimistic - optimistic) / (double)spreadDivisor.Value);
    }

    /// <inheritdoc />
    protected override IEnumerable<object?> GetEqualityComponents()
    {
        yield return Optimistic;
        yield return Pessimistic;
        yield return MostLikely;
    }

    private static BusinessRuleValidationException RuleException(string code, string property, string message)
        => new ErrorBuilder()
            .WithCode(code)
            .WithMessage(message)
            .WithDetail(property, message)
            .BuildValidationException();
}
