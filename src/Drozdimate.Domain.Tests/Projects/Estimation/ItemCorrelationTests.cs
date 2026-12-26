using Drozdimate.Domain.Projects.Estimation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Estimation;

public class ItemCorrelationTests
{
    private const string Message = "The correlation must be from 0 to 1, with at most 2 decimal places.";

    public static TheoryData<decimal> Accepted { get; } = [0m, 0.01m, 0.2m, 0.63m, 0.99m, 1m, 1.000m];

    public static TheoryData<decimal> OutOfRange { get; } = [-0.01m, 1.01m, 20m];

    [Theory]
    [MemberData(nameof(Accepted))]
    public void CreateOrThrow_accepts_0_to_1_with_at_most_two_decimals(decimal value)
    {
        // Act
        var result = ItemCorrelation.CreateOrThrow(value);

        // Assert
        Assert.Equal(value, result.Value);
    }

    [Theory]
    [MemberData(nameof(OutOfRange))]
    public void CreateOrThrow_rejects_a_value_outside_the_range(decimal value)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ItemCorrelation.CreateOrThrow(value));

        // Assert
        Assert.Equal(ItemCorrelation.OutOfRangeErrorCode, exception.Code?.Key);
        Assert.Equal([Message], exception.DetailsDictionary[nameof(EstimationSettings.Correlation)]);
    }

    [Fact]
    public void CreateOrThrow_rejects_more_decimals_than_allowed()
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ItemCorrelation.CreateOrThrow(0.123m));

        // Assert
        Assert.Equal(ItemCorrelation.TooPreciseErrorCode, exception.Code?.Key);
        Assert.Equal([Message], exception.DetailsDictionary[nameof(EstimationSettings.Correlation)]);
    }

    [Fact]
    public void Equality_compares_the_value()
    {
        // Arrange
        var a = ItemCorrelation.CreateOrThrow(0.2m);
        var b = ItemCorrelation.CreateOrThrow(0.2m);
        var c = ItemCorrelation.CreateOrThrow(0.21m);

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
