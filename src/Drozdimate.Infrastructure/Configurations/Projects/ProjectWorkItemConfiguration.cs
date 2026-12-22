using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Infrastructure.Conversions.Projects;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="ProjectWorkItem"/> onto <c>[projects].[ProjectWorkItem]</c>.
/// </summary>
/// <remarks>
/// As for areas, no unique index covers the position: a move rewrites positions one row at a time, which would pass through duplicates.
/// </remarks>
public sealed class ProjectWorkItemConfiguration : IEntityTypeConfiguration<ProjectWorkItem>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<ProjectWorkItem> builder)
    {
        builder.ToTable("ProjectWorkItem", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        builder.Property(x => x.Position).IsRequired();

        builder.Property(x => x.Name)
               .HasConversion(WorkItemNameConversion.Converter)
               .HasMaxLength(WorkItemName.ValueMaxLength)
               .IsRequired();

        // Longer than NVARCHAR(4000) allows; the SQL CHECK constraint enforces ValueMaxLength
        builder.Property(x => x.Description)
               .HasConversion(WorkItemDescriptionConversion.Converter)
               .HasColumnType("nvarchar(max)")
               .IsRequired();

        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();

        // The two relationships only tell EF the order of inserts and deletes.
        // SQL Server allows one cascade path from a project to its items, which goes through the breakdown (error 1785)
        builder.HasOne<ProjectArea>()
               .WithMany()
               .HasForeignKey(x => x.AreaId)
               .IsRequired()
               .OnDelete(DeleteBehavior.ClientNoAction);

        builder.HasOne<ProjectWorkItem>()
               .WithMany()
               .HasForeignKey(x => x.ParentWorkItemId)
               .IsRequired(false)
               .OnDelete(DeleteBehavior.ClientNoAction);
    }
}
