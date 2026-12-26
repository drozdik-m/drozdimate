using Drozdimate.Domain.Projects.Estimation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Estimation;

public class SpreadDivisorTests
{
    private const string Message = "The spread divisor must be from 1 to 6, with at most 1 decimal place.";

    public static TheoryData<decimal> Accepted { get; } = [1m, 1.1m, 2.6m, 5.9m, 6m, 6.00m];

    public static TheoryData<decimal> OutOfRange { get; } = [0m, 0.9m, 6.1m, -6m];

    [Theory]
    [MemberData(nameof(Accepted))]
    public void CreateOrThrow_accepts_1_to_6_with_at_most_one_decimal(decimal value)
    {
        // Act
        var result = SpreadDivisor.CreateOrThrow(value);

        // Assert
        Assert.Equal(value, result.Value);
    }

    [Theory]
    [MemberData(nameof(OutOfRange))]
    public void CreateOrThrow_rejects_a_value_outside_the_range(decimal value)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => SpreadDivisor.CreateOrThrow(value));

        // Assert
        Assert.Equal(SpreadDivisor.OutOfRangeErrorCode, exception.Code?.Key);
        Assert.Equal([Message], exception.DetailsDictionary[nameof(EstimationSettings.SpreadDivisor)]);
    }

    [Fact]
    public void CreateOrThrow_rejects_more_decimals_than_allowed()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => SpreadDivisor.CreateOrThrow(2.65m));

        // Assert
        Assert.Equal(SpreadDivisor.TooPreciseErrorCode, exception.Code?.Key);
        Assert.Equal([Message], exception.DetailsDictionary[nameof(EstimationSettings.SpreadDivisor)]);
    }

    [Fact]
    public void Equality_compares_the_value()
    {
        // Arrange
        var a = SpreadDivisor.CreateOrThrow(6m);
        var b = SpreadDivisor.CreateOrThrow(6m);
        var c = SpreadDivisor.CreateOrThrow(5.9m);

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
