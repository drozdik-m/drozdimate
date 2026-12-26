using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Tests.Projects.WorkItems;

namespace Drozdimate.Domain.Tests.Projects.Estimation;

public class EffortTotalTests
{
    /// <summary>
    /// Gets the table of FR-018: number of leaves of 1 / 6 / 2, correlation, spread divisor, confidence, expected effort, uncertainty, and the ends of the range.
    /// </summary>
    public static TheoryData<int, decimal, decimal, int, double, double, double, double> Rows => new()
    {
        { 1, 0.2m, 6, 80, 2.5, 0.83, 1.4, 3.6 },
        { 10, 0.2m, 6, 80, 25.0, 4.41, 19, 31 },
        { 10, 0, 6, 80, 25.0, 2.64, 22, 28 },
        { 10, 1, 6, 80, 25.0, 8.33, 14, 36 },
        { 10, 0.2m, 2.6m, 80, 25.0, 10.18, 12, 38 },
        { 10, 0.2m, 6, 95, 25.0, 4.41, 16, 34 },
        { 300, 0.2m, 6, 80, 750.0, 112.55, 606, 894 },
    };

    [Theory]
    [MemberData(nameof(Rows))]
    public void Equal_leaves_give_the_results_of_the_table(int leaves, decimal correlation, decimal divisor, int confidence, double expected, double uncertainty, double low, double high)
    {
        // Arrange
        var settings = Settings(correlation, divisor, confidence);

        // Act
        var total = EffortTotal.Of(Enumerable.Repeat(WorkItemTree.Estimate(1, 6, 2).ToEffort(settings.SpreadDivisor), leaves), settings);

        // Assert
        Assert.Equal((leaves, leaves), (total.LeafCount, total.EstimatedLeafCount));
        AssertEffort(total, expected, uncertainty, low, high);
    }

    [Fact]
    public void Different_leaves_give_the_result_of_the_table()
    {
        // Arrange
        ThreePointEstimate[] estimates =
        [
            WorkItemTree.Estimate(1, 6, 2),
            WorkItemTree.Estimate(0.5m, 1.5m, 1),
            WorkItemTree.Estimate(3, 3, 3),
            WorkItemTree.Estimate(0, 0, 0),
        ];

        // Act
        var total = EffortTotal.Of(estimates.Select(e => e.ToEffort(EstimationSettings.Default.SpreadDivisor)), EstimationSettings.Default);

        // Assert
        Assert.Equal((4, 4), (total.LeafCount, total.EstimatedLeafCount));
        AssertEffort(total, 6.5, 0.88, 5.4, 7.6);
    }

    [Fact]
    public void The_low_end_is_never_below_zero()
    {
        // Act
        var total = EffortTotal.Of([WorkItemTree.Estimate(0, 6, 0).ToEffort(EstimationSettings.Default.SpreadDivisor)], EstimationSettings.Default);

        // Assert
        AssertEffort(total, 1.0, 1.00, 0.0, 2.3);
        Assert.Equal(0, total.Effort?.Low);
    }

    [Fact]
    public void Without_any_uncertainty_both_ends_are_the_expected_effort()
    {
        // Act
        var total = EffortTotal.Of([new ItemEffort(4, 0), new ItemEffort(8, 0)], EstimationSettings.Default);

        // Assert
        Assert.Equal(new EffortRange(12, 0, 12, 12), total.Effort);
    }

    [Fact]
    public void Missing_estimates_are_counted_and_change_no_number()
    {
        // Arrange
        var leaf = new ItemEffort(2.5, 0.5);

        // Act
        var total = EffortTotal.Of([leaf, null, leaf, null, null], EstimationSettings.Default);

        // Assert
        Assert.Equal((5, 2), (total.LeafCount, total.EstimatedLeafCount));
        Assert.Equal(EffortTotal.Of([leaf, leaf], EstimationSettings.Default).Effort, total.Effort);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(3)]
    public void Without_any_estimate_there_is_no_effort(int leaves)
    {
        // Act
        var total = EffortTotal.Of(Enumerable.Repeat<ItemEffort?>(null, leaves), EstimationSettings.Default);

        // Assert
        Assert.Equal(new EffortTotal(leaves, 0, null), total);
    }

    private static EstimationSettings Settings(decimal correlation, decimal divisor, int confidence)
        => EstimationSettings.Create(ItemCorrelation.CreateOrThrow(correlation), SpreadDivisor.CreateOrThrow(divisor), RangeConfidence.CreateOrThrow(confidence));

    /// <summary>
    /// Compares with numbers as people see them: ends in whole man-hours from an expected effort of 10 on, with one decimal below that.
    /// </summary>
    private static void AssertEffort(EffortTotal total, double expected, double uncertainty, double low, double high)
    {
        Assert.NotNull(total.Effort);
        var decimals = expected < 10 ? 1 : 0;
        Assert.Equal(expected, total.Effort.Expected, tolerance: 1e-9);
        Assert.Equal(uncertainty, Math.Round(total.Effort.Uncertainty, 2));
        Assert.Equal((low, high), (Math.Round(total.Effort.Low, decimals), Math.Round(total.Effort.High, decimals)));
    }
}
