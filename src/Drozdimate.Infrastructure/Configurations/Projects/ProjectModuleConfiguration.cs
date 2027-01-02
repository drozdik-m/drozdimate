using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Infrastructure.Conversions;
using Drozdimate.Infrastructure.Conversions.Projects;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="ProjectModule"/> onto <c>[projects].[ProjectModule]</c>.
/// </summary>
/// <remarks>
/// As for areas, no unique index covers the position: a move rewrites positions one row at a time, which would pass through duplicates.
/// </remarks>
public sealed class ProjectModuleConfiguration : IEntityTypeConfiguration<ProjectModule>
{
    /// <summary>
    /// The unique index that keeps the name of a module once per project.
    /// </summary>
    public const string PlanNameIndexName = "UX_ProjectModule_VariantPlanId_Name";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<ProjectModule> builder)
    {
        builder.ToTable("ProjectModule", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        builder.Property(x => x.Position).IsRequired();

        builder.Property(x => x.Name)
               .HasConversion(ModuleNameConversion.Converter)
               .HasMaxLength(ModuleName.ValueMaxLength)
               .IsRequired();

        builder.Property(x => x.Color)
               .HasConversion(EnumerationConversion<ModuleColor>.Converter)
               .HasMaxLength(EnumerationConversion<ModuleColor>.MaxLength)
               .IsRequired();

        builder.Property(x => x.Description)
               .HasConversion(ModuleDescriptionConversion.Converter)
               .HasMaxLength(ModuleDescription.ValueMaxLength)
               .IsRequired();

        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();

        builder.HasIndex(VariantPlanConfiguration.VariantPlanIdPropertyName, nameof(ProjectModule.Name))
               .IsUnique()
               .HasDatabaseName(PlanNameIndexName);
    }
}
