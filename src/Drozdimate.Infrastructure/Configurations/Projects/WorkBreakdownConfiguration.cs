using Drozdimate.Domain.Projects.WorkItems;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="WorkBreakdown"/> onto <c>[projects].[WorkBreakdown]</c>, with its items in <c>[projects].[ProjectWorkItem]</c>.
/// </summary>
public sealed class WorkBreakdownConfiguration : IEntityTypeConfiguration<WorkBreakdown>
{
    /// <summary>
    /// The shadow foreign key of an item to its breakdown; the domain does not hold it.
    /// </summary>
    public const string ItemWorkBreakdownIdPropertyName = "WorkBreakdownId";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<WorkBreakdown> builder)
    {
        builder.ToTable("WorkBreakdown", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        // Every change of the trees' structure writes this column, so two of them never both succeed on the same state
        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();

        // A breakdown without its items would look empty, so they always load together
        builder.HasMany(x => x.Items)
               .WithOne()
               .HasForeignKey(ItemWorkBreakdownIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(x => x.Items)
               .UsePropertyAccessMode(PropertyAccessMode.Field)
               .AutoInclude();
    }
}
