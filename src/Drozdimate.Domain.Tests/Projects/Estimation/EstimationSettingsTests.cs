using Drozdimate.Domain.Projects.Estimation;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Estimation;

public class EstimationSettingsTests
{
    [Fact]
    public void The_defaults_are_0_2_and_6_and_80_percent()
    {
        // Act
        var settings = EstimationSettings.Default;

        // Assert
        Assert.Equal(0.2m, settings.Correlation.Value);
        Assert.Equal(6, settings.SpreadDivisor.Value);
        Assert.Equal(80, settings.RangeConfidence.Value);
    }

    [Fact]
    public void Equality_compares_all_three_settings()
    {
        // Arrange
        var a = Settings(0.2m, 6, 80);
        var b = Settings(0.2m, 6, 80);
        var c = Settings(0.3m, 6, 80);

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
        Assert.NotEqual(a, Settings(0.2m, 5, 80));
        Assert.NotEqual(a, Settings(0.2m, 6, 90));
    }

    private static EstimationSettings Settings(decimal correlation, decimal divisor, int confidence)
        => EstimationSettings.Create(
            ItemCorrelation.CreateOrThrow(correlation),
            SpreadDivisor.CreateOrThrow(divisor),
            RangeConfidence.CreateOrThrow(confidence));
}
