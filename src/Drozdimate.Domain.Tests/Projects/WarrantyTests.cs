using Drozdimate.Domain.Projects;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects;

public class WarrantyTests
{
    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(20)]
    [InlineData(99)]
    [InlineData(100)]
    public void CreateOrThrow_accepts_a_whole_percent_from_0_to_100(int percent)
    {
        // Act
        var warranty = Warranty.CreateOrThrow(percent);

        // Assert
        Assert.Equal(percent, warranty.Value);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(101)]
    [InlineData(int.MinValue)]
    [InlineData(int.MaxValue)]
    public void CreateOrThrow_rejects_a_value_outside_0_to_100(int percent)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => Warranty.CreateOrThrow(percent));

        // Assert
        Assert.Equal(Warranty.OutOfRangeErrorCode, exception.Code?.Key);
        Assert.Equal(["The warranty must be a whole number from 0 to 100."], exception.DetailsDictionary[nameof(Project.Warranty)]);
    }

    [Fact]
    public void Default_is_20_percent()
    {
        // Assert
        Assert.Equal(20, Warranty.Default.Value);
    }

    [Fact]
    public void Equality_compares_the_value()
    {
        // Arrange
        var a = Warranty.CreateOrThrow(15);
        var b = Warranty.CreateOrThrow(15);
        var c = Warranty.CreateOrThrow(16);

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }
}
