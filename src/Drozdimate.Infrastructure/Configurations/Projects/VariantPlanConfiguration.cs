using Drozdimate.Domain.Projects.Variants;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="VariantPlan"/> onto <c>[projects].[VariantPlan]</c>, with its modules in <c>[projects].[ProjectModule]</c> and its variants in <c>[projects].[ProjectVariant]</c>.
/// </summary>
public sealed class VariantPlanConfiguration : IEntityTypeConfiguration<VariantPlan>
{
    /// <summary>
    /// The shadow foreign key of a module or a variant to its plan; the domain does not hold it.
    /// </summary>
    public const string VariantPlanIdPropertyName = "VariantPlanId";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<VariantPlan> builder)
    {
        builder.ToTable("VariantPlan", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        // Every change of a module or a variant writes this column, so two of them never both succeed on the same state
        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();

        builder.HasMany(x => x.Modules)
               .WithOne()
               .HasForeignKey(VariantPlanIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.Variants)
               .WithOne()
               .HasForeignKey(VariantPlanIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        // A plan without its lists would look empty, so they always load together. A query that ignores automatic includes has to name them.
        // The properties return sorted sequences, so EF reads and fills the backing lists
        builder.Navigation(x => x.Modules)
               .HasField("_modules")
               .UsePropertyAccessMode(PropertyAccessMode.Field)
               .AutoInclude();

        builder.Navigation(x => x.Variants)
               .HasField("_variants")
               .UsePropertyAccessMode(PropertyAccessMode.Field)
               .AutoInclude();
    }
}
