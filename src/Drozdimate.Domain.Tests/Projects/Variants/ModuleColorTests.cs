using Drozdimate.Domain.Projects.Variants;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class ModuleColorTests
{
    [Fact]
    public void The_stored_names_have_their_order()
    {
        // Act
        var names = ModuleColor.InOrder.Select(e => e.Name.Key);

        // Assert: the names the database allows, in the order of FR-004
        Assert.Equal(["violet", "indigo", "blue", "cyan", "teal", "olive", "orange", "brown", "pink", "gray"], names);
    }

    [Fact]
    public void Every_color_has_a_place_in_the_order()
    {
        // Act & Assert
        Assert.Equal(ModuleColor.GetAll().Count(), ModuleColor.InOrder.Distinct().Count());
    }
}
