using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Infrastructure.Conversions.Projects;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="ProjectVariant"/> onto <c>[projects].[ProjectVariant]</c>, with the modules it contains in <c>[projects].[ProjectVariantModule]</c>.
/// </summary>
/// <remarks>
/// As for areas, no unique index covers the position: a move rewrites positions one row at a time, which would pass through duplicates.
/// </remarks>
public sealed class ProjectVariantConfiguration : IEntityTypeConfiguration<ProjectVariant>
{
    /// <summary>
    /// The unique index that keeps the name of a variant once per project.
    /// </summary>
    public const string PlanNameIndexName = "UX_ProjectVariant_VariantPlanId_Name";

    /// <summary>
    /// The shadow foreign key of a contained module to its variant; the domain does not hold it.
    /// </summary>
    public const string VariantIdPropertyName = "VariantId";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<ProjectVariant> builder)
    {
        builder.ToTable("ProjectVariant", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        builder.Property(x => x.Position).IsRequired();

        builder.Property(x => x.Name)
               .HasConversion(VariantNameConversion.Converter)
               .HasMaxLength(VariantName.ValueMaxLength)
               .IsRequired();

        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();

        builder.Ignore(x => x.ModuleIds);

        builder.HasMany(x => x.Modules)
               .WithOne()
               .HasForeignKey(VariantIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        // A variant without its modules would look as if it had none, so they always load together
        builder.Navigation(x => x.Modules)
               .HasField("_modules")
               .UsePropertyAccessMode(PropertyAccessMode.Field)
               .AutoInclude();

        builder.HasIndex(VariantPlanConfiguration.VariantPlanIdPropertyName, nameof(ProjectVariant.Name))
               .IsUnique()
               .HasDatabaseName(PlanNameIndexName);
    }
}
