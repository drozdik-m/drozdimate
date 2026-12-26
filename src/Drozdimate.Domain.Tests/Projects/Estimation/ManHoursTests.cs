using Drozdimate.Domain.Projects.Estimation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Estimation;

public class ManHoursTests
{
    public static TheoryData<decimal> Accepted { get; } = [0m, 0.01m, 0.5m, 1m, 2.25m, 999.99m, 1_000m, 1_000.00m];

    public static TheoryData<decimal> OutOfRange { get; } = [-0.01m, -1m, 1_000.01m, 1_000.001m, decimal.MinValue, decimal.MaxValue];

    [Theory]
    [MemberData(nameof(Accepted))]
    public void CreateOrThrow_accepts_0_to_1000_with_at_most_two_decimals(decimal hours)
    {
        // Act
        var effort = ManHours.CreateOrThrow(hours);

        // Assert
        Assert.Equal(hours, effort.Value);
    }

    [Theory]
    [MemberData(nameof(OutOfRange))]
    public void CreateOrThrow_rejects_an_effort_outside_the_range(decimal hours)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ManHours.CreateOrThrow(hours));

        // Assert
        Assert.Equal(ManHours.OutOfRangeErrorCode, exception.Code?.Key);
        Assert.Equal(["An effort must be from 0 to 1,000 man-hours."], exception.DetailsDictionary[nameof(ManHours)]);
    }

    [Fact]
    public void CreateOrThrow_rejects_a_third_decimal_instead_of_rounding_it()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ManHours.CreateOrThrow(1.234m));

        // Assert
        Assert.Equal(ManHours.TooPreciseErrorCode, exception.Code?.Key);
        Assert.Equal(["An effort can have at most 2 decimal places."], exception.DetailsDictionary[nameof(ManHours)]);
    }

    [Fact]
    public void Trailing_zeros_do_not_count_as_decimals()
    {
        // Act
        var effort = ManHours.CreateOrThrow(1.5000m);

        // Assert
        Assert.Equal(ManHours.CreateOrThrow(1.5m), effort);
    }

    [Fact]
    public void Equality_compares_the_value()
    {
        // Arrange
        var a = ManHours.CreateOrThrow(2.5m);
        var b = ManHours.CreateOrThrow(2.5m);
        var c = ManHours.CreateOrThrow(2.51m);

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
