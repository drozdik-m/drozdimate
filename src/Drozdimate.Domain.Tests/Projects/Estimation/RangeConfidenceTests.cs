using Drozdimate.Domain.Projects.Estimation;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Estimation;

public class RangeConfidenceTests
{
    [Theory]
    [InlineData(50, 0.674)]
    [InlineData(80, 1.282)]
    [InlineData(90, 1.645)]
    [InlineData(95, 1.960)]
    public void CreateOrThrow_accepts_the_offered_confidences_and_knows_their_factor(int percent, double factor)
    {
        // Act
        var confidence = RangeConfidence.CreateOrThrow(percent);

        // Assert
        Assert.Equal(percent, confidence.Value);
        Assert.Equal(factor, confidence.Factor);
    }

    [Theory]
    [InlineData(-80)]
    [InlineData(0)]
    [InlineData(49)]
    [InlineData(68)]
    [InlineData(81)]
    [InlineData(99)]
    [InlineData(100)]
    public void CreateOrThrow_rejects_every_other_confidence(int percent)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => RangeConfidence.CreateOrThrow(percent));

        // Assert
        Assert.Equal(RangeConfidence.NotAllowedErrorCode, exception.Code?.Key);
        Assert.Equal(["The range confidence must be 50, 80, 90 or 95 %."], exception.DetailsDictionary[nameof(EstimationSettings.RangeConfidence)]);
    }

    [Fact]
    public void Exactly_four_confidences_are_offered()
    {
        // Assert
        Assert.Equal([50, 80, 90, 95], RangeConfidence.Factors.Keys.Order());
    }

    [Fact]
    public void Equality_compares_the_value()
    {
        // Arrange
        var a = RangeConfidence.CreateOrThrow(80);
        var b = RangeConfidence.CreateOrThrow(80);
        var c = RangeConfidence.CreateOrThrow(90);

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
