using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Infrastructure.Conversions;
using Drozdimate.Infrastructure.Conversions.Projects;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="ProjectBoundary"/> onto <c>[projects].[ProjectBoundary]</c>.
/// </summary>
/// <remarks>
/// As for areas, no unique index covers the position: a move rewrites positions one row at a time, which would pass through duplicates.
/// </remarks>
public sealed class ProjectBoundaryConfiguration : IEntityTypeConfiguration<ProjectBoundary>
{
    /// <summary>
    /// The foreign key of the own module. A save breaks it when someone else deleted the module, or assigned a boundary to a module being deleted.
    /// </summary>
    public const string ModuleForeignKeyName = "FK_ProjectBoundary_ProjectModule_ModuleId";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<ProjectBoundary> builder)
    {
        builder.ToTable("ProjectBoundary", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        builder.Property(x => x.Type)
               .HasConversion(EnumerationConversion<BoundaryType>.Converter)
               .HasMaxLength(EnumerationConversion<BoundaryType>.MaxLength)
               .IsRequired();

        builder.Property(x => x.Position).IsRequired();

        builder.Property(x => x.Text)
               .HasConversion(BoundaryTextConversion.Converter)
               .HasMaxLength(BoundaryText.ValueMaxLength)
               .IsRequired();

        // Longer than NVARCHAR(4000) allows; the SQL CHECK constraint enforces ValueMaxLength
        builder.Property(x => x.Description)
               .HasConversion(BoundaryDescriptionConversion.Converter)
               .HasColumnType("nvarchar(max)")
               .IsRequired();

        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();

        // Tells EF to write a cleared source before it deletes the document.
        // The database has no cascade here, because SQL Server refuses a second path from a project to its boundaries (error 1785)
        builder.HasOne<ProjectDocument>()
               .WithMany()
               .HasForeignKey(x => x.SourceDocumentId)
               .IsRequired(false)
               .OnDelete(DeleteBehavior.ClientNoAction);

        builder.Property(x => x.ModuleConcurrencyToken).IsConcurrencyToken();

        // Tells EF to write a removed module before it deletes the module. The database has no cascade here, for the same reason as above
        builder.HasOne<ProjectModule>()
               .WithMany()
               .HasForeignKey(x => x.ModuleId)
               .IsRequired(false)
               .OnDelete(DeleteBehavior.ClientNoAction);
    }
}
