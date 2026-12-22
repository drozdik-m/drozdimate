using Drozdimate.Domain.Projects;
using Drozdimate.Infrastructure.Conversions.Projects;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="ProjectArea"/> onto <c>[projects].[ProjectArea]</c>.
/// </summary>
/// <remarks>
/// There is no unique index on the position: a move rewrites positions one row at a time, which would pass through duplicates.
/// The domain keeps positions without gaps or duplicates.
/// </remarks>
public sealed class ProjectAreaConfiguration : IEntityTypeConfiguration<ProjectArea>
{
    /// <summary>
    /// The unique index that keeps an area name once per project.
    /// </summary>
    public const string ProjectNameIndexName = "UX_ProjectArea_ProjectId_Name";

    /// <summary>
    /// The precision of the share column, <c>DECIMAL(3, 0)</c>.
    /// </summary>
    private const int SharePrecision = 3;

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<ProjectArea> builder)
    {
        builder.ToTable("ProjectArea", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        builder.Property(x => x.Name)
               .HasConversion(ProjectAreaNameConversion.Converter)
               .HasMaxLength(ProjectAreaName.ValueMaxLength)
               .IsRequired();

        builder.Property(x => x.Description)
               .HasConversion(ProjectAreaDescriptionConversion.Converter)
               .HasMaxLength(ProjectAreaDescription.ValueMaxLength)
               .IsRequired();

        builder.Property(x => x.TargetWorkloadShare)
               .HasConversion(WorkloadShareConversion.Converter)
               .HasPrecision(SharePrecision, 0)
               .IsRequired();

        builder.Property(x => x.Position).IsRequired();

        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();

        builder.HasIndex(ProjectConfiguration.AreaProjectIdPropertyName, nameof(ProjectArea.Name))
               .IsUnique()
               .HasDatabaseName(ProjectNameIndexName);
    }
}
