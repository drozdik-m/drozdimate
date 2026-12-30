using Drozdimate.Domain.Projects.Estimation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Estimation;

public class ThreePointEstimateTests
{
    public static TheoryData<decimal> OutsideOneToSix { get; } = [0m, 0.99m, 6.01m];

    public static TheoryData<decimal, decimal, decimal, decimal, double, double> Efforts { get; } = new()
    {
        { 1, 2, 6, 6, 2.5, 0.8333333333 },
        { 1, 2, 6, 2.6m, 2.5, 1.9230769231 },
        { 0.5m, 1, 1.5m, 6, 1, 0.1666666667 },
        { 3, 3, 3, 6, 3, 0 },
        { 0, 0, 0, 1, 0, 0 },
    };

    [Theory]
    [InlineData(1, 2, 6)]
    [InlineData(1, 1, 6)]
    [InlineData(1, 6, 6)]
    [InlineData(3, 3, 3)]
    [InlineData(0, 0, 0)]
    [InlineData(0, 500, 1000)]
    public void Create_accepts_a_most_likely_effort_within_the_range(int optimistic, int mostLikely, int pessimistic)
    {
        // Act
        var estimate = Estimate(optimistic, mostLikely, pessimistic);

        // Assert
        Assert.Equal(optimistic, estimate.Optimistic.Value);
        Assert.Equal(pessimistic, estimate.Pessimistic.Value);
        Assert.Equal(mostLikely, estimate.MostLikely.Value);
    }

    [Fact]
    public void Create_rejects_a_pessimistic_effort_below_the_optimistic_one()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => Estimate(2, 2, 1.99m));

        // Assert
        Assert.Equal(ThreePointEstimate.PessimisticBelowOptimisticErrorCode, exception.Code?.Key);
        Assert.Equal(["The pessimistic effort cannot be below the optimistic one."], exception.DetailsDictionary[nameof(ThreePointEstimate.Pessimistic)]);
    }

    [Theory]
    [MemberData(nameof(OutsideOneToSix))]
    public void Create_rejects_a_most_likely_effort_outside_the_range(decimal mostLikely)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => Estimate(1, mostLikely, 6));

        // Assert
        Assert.Equal(ThreePointEstimate.MostLikelyOutsideRangeErrorCode, exception.Code?.Key);
        Assert.Equal(["The most likely effort must be between 1 and 6."], exception.DetailsDictionary[nameof(ThreePointEstimate.MostLikely)]);
    }

    [Fact]
    public void The_message_names_the_range_with_separators_and_without_trailing_zeros()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => Estimate(0.50m, 0, 1000.00m));

        // Assert
        Assert.Equal(["The most likely effort must be between 0.5 and 1,000."], exception.DetailsDictionary[nameof(ThreePointEstimate.MostLikely)]);
    }

    [Fact]
    public void The_range_is_checked_before_the_most_likely_effort()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => Estimate(6, 9, 1));

        // Assert
        Assert.Equal(ThreePointEstimate.PessimisticBelowOptimisticErrorCode, exception.Code?.Key);
        Assert.False(exception.DetailsDictionary.ContainsKey(nameof(ThreePointEstimate.MostLikely)));
    }

    [Theory]
    [MemberData(nameof(Efforts))]
    public void ToEffort_weighs_the_most_likely_effort_four_times_and_divides_the_range(
        decimal optimistic, decimal mostLikely, decimal pessimistic, decimal divisor, double expected, double uncertainty)
    {
        // Arrange
        var estimate = Estimate(optimistic, mostLikely, pessimistic);

        // Act
        var effort = estimate.ToEffort(SpreadDivisor.CreateOrThrow(divisor));

        // Assert
        Assert.Equal(expected, effort.Expected, precision: 9);
        Assert.Equal(uncertainty, effort.Uncertainty, precision: 9);
    }

    [Fact]
    public void Equality_compares_all_three_numbers()
    {
        // Arrange
        var a = Estimate(1, 2, 6);
        var b = Estimate(1, 2, 6);
        var c = Estimate(1, 3, 6);

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
        Assert.NotEqual(a, Estimate(0, 2, 6));
        Assert.NotEqual(a, Estimate(1, 2, 5));
    }

    private static ThreePointEstimate Estimate(decimal optimistic, decimal mostLikely, decimal pessimistic)
        => ThreePointEstimate.Create(ManHours.CreateOrThrow(optimistic), ManHours.CreateOrThrow(mostLikely), ManHours.CreateOrThrow(pessimistic));
}
