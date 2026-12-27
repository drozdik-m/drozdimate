using Drozdimate.Domain.Projects.Boundaries;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

public class BoundaryTypeTests
{
    [Fact]
    public void The_stored_names_are_those_the_database_allows()
    {
        // Act
        var names = BoundaryType.GetAll().Select(e => e.Name.Key);

        // Assert
        Assert.Equal(["assumption", "constraint", "exclusion"], names.Order());
    }

    [Fact]
    public void The_groups_have_their_order_headings_and_explanations()
    {
        // Act
        var groups = BoundaryType.InOrder.Select(e => (e, e.Heading, e.Explanation));

        // Assert: the wording of FR-011
        Assert.Equal(
            [
                (BoundaryType.Constraint, "Constraints", "What we must respect, because it is given or the client asks for it."),
                (BoundaryType.Assumption, "Assumptions", "What we believe but nobody has confirmed. The estimate relies on it."),
                (BoundaryType.Exclusion, "Exclusions", "What we will not do."),
            ],
            groups);
    }

    [Fact]
    public void Every_type_has_a_place_in_the_order()
    {
        // Act & Assert
        Assert.Equal(BoundaryType.GetAll().Count(), BoundaryType.InOrder.Distinct().Count());
    }
}
