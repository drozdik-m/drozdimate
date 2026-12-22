using Drozdimate.Domain.Projects;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects;

public class WorkloadShareTests
{
    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(55)]
    [InlineData(99)]
    [InlineData(100)]
    public void CreateOrThrow_accepts_a_whole_percent_from_0_to_100(int percent)
    {
        // Act
        var share = WorkloadShare.CreateOrThrow(percent);

        // Assert
        Assert.Equal(percent, share.Value);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(101)]
    [InlineData(int.MinValue)]
    [InlineData(int.MaxValue)]
    public void CreateOrThrow_rejects_a_value_outside_0_to_100(int percent)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => WorkloadShare.CreateOrThrow(percent));

        // Assert
        Assert.Equal(WorkloadShare.OutOfRangeErrorCode, exception.Code?.Key);
        Assert.Equal(["An area share must be a whole number from 0 to 100."], exception.DetailsDictionary[nameof(ProjectArea.TargetWorkloadShare)]);
    }

    [Fact]
    public void Equality_compares_the_value()
    {
        // Arrange
        var a = WorkloadShare.CreateOrThrow(15);
        var b = WorkloadShare.CreateOrThrow(15);
        var c = WorkloadShare.CreateOrThrow(16);

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
