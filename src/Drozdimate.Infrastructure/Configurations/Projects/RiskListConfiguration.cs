using Drozdimate.Domain.Projects.Risks;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="RiskList"/> onto <c>[projects].[RiskList]</c>, with its risks in <c>[projects].[ProjectRisk]</c>.
/// </summary>
public sealed class RiskListConfiguration : IEntityTypeConfiguration<RiskList>
{
    /// <summary>
    /// The shadow foreign key of a risk to its list; the domain does not hold it.
    /// </summary>
    public const string RiskListIdPropertyName = "RiskListId";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<RiskList> builder)
    {
        builder.ToTable("RiskList", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        // Every change of the members or their order writes this column, so two of them never both succeed on the same state
        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();

        builder.HasMany(x => x.Risks)
               .WithOne()
               .HasForeignKey(RiskListIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        // A list without its risks would look empty, so they always load together. A query that ignores automatic includes has to name them.
        // The property returns a sorted sequence, so EF reads and fills the backing list
        builder.Navigation(x => x.Risks)
               .HasField("_risks")
               .UsePropertyAccessMode(PropertyAccessMode.Field)
               .AutoInclude();
    }
}
