using Drozdimate.Domain.Projects.Boundaries;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="BoundaryList"/> onto <c>[projects].[BoundaryList]</c>, with its boundaries in <c>[projects].[ProjectBoundary]</c>.
/// </summary>
public sealed class BoundaryListConfiguration : IEntityTypeConfiguration<BoundaryList>
{
    /// <summary>
    /// The shadow foreign key of a boundary to its list; the domain does not hold it.
    /// </summary>
    public const string BoundaryListIdPropertyName = "BoundaryListId";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<BoundaryList> builder)
    {
        builder.ToTable("BoundaryList", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        // Every change of the order or of a source writes this column, so two of them never both succeed on the same state
        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();

        builder.HasMany(x => x.Boundaries)
               .WithOne()
               .HasForeignKey(BoundaryListIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        // A list without its boundaries would look empty, so they always load together. A query that ignores automatic includes has to name them.
        // The property returns a sorted sequence, so EF reads and fills the backing list
        builder.Navigation(x => x.Boundaries)
               .HasField("_boundaries")
               .UsePropertyAccessMode(PropertyAccessMode.Field)
               .AutoInclude();
    }
}
