using Drozdimate.Domain.Projects.Risks;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Risks;

public class RiskImpactMhTests
{
    public static TheoryData<decimal> Accepted { get; } = [0m, 0.01m, 0.5m, 120m, 9_999.99m, 10_000m, 10_000.00m];

    public static TheoryData<decimal> OutOfRange { get; } = [-0.01m, -1m, 10_000.01m, 10_000.001m, decimal.MinValue, decimal.MaxValue];

    [Theory]
    [MemberData(nameof(Accepted))]
    public void CreateOrThrow_accepts_0_to_10000_with_at_most_two_decimals(decimal hours)
    {
        // Act
        var impact = RiskImpactMh.CreateOrThrow(hours);

        // Assert
        Assert.Equal(hours, impact.Value);
    }

    [Theory]
    [MemberData(nameof(OutOfRange))]
    public void CreateOrThrow_rejects_an_impact_outside_the_range(decimal hours)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => RiskImpactMh.CreateOrThrow(hours));

        // Assert
        Assert.Equal(RiskImpactMh.OutOfRangeErrorCode, exception.Code?.Key);
        Assert.Equal(["The impact of a risk must be from 0 to 10,000 man-hours."], exception.DetailsDictionary[nameof(ProjectRisk.ImpactMh)]);
    }

    [Fact]
    public void CreateOrThrow_rejects_a_third_decimal_instead_of_rounding_it()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => RiskImpactMh.CreateOrThrow(12.345m));

        // Assert
        Assert.Equal(RiskImpactMh.TooPreciseErrorCode, exception.Code?.Key);
        Assert.Equal(["The impact of a risk can have at most 2 decimal places."], exception.DetailsDictionary[nameof(ProjectRisk.ImpactMh)]);
    }

    [Fact]
    public void Trailing_zeros_do_not_count_as_decimals()
    {
        // Act
        var impact = RiskImpactMh.CreateOrThrow(1.5000m);

        // Assert
        Assert.Equal(RiskImpactMh.CreateOrThrow(1.5m), impact);
    }

    [Fact]
    public void Equality_compares_the_value()
    {
        // Arrange
        var a = RiskImpactMh.CreateOrThrow(120m);
        var b = RiskImpactMh.CreateOrThrow(120m);
        var c = RiskImpactMh.CreateOrThrow(120.01m);

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
