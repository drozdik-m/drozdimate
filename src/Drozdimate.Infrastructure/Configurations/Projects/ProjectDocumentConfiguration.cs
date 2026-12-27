using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Infrastructure.Conversions;
using Drozdimate.Infrastructure.Conversions.Projects;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="ProjectDocument"/> onto <c>[projects].[ProjectDocument]</c>.
/// </summary>
/// <remarks>
/// As for areas, no unique index covers the position: a move rewrites positions one row at a time, which would pass through duplicates.
/// The foreign key to <c>[users].[User]</c> exists in SQL only, like that of a member.
/// </remarks>
public sealed class ProjectDocumentConfiguration : IEntityTypeConfiguration<ProjectDocument>
{
    /// <summary>
    /// The unique index that keeps a document name once per project.
    /// </summary>
    public const string ProjectNameIndexName = "UX_ProjectDocument_ProjectId_Name";

    /// <summary>
    /// The shadow foreign key of a content to its document; the domain does not hold it.
    /// </summary>
    public const string ContentDocumentIdPropertyName = "DocumentId";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<ProjectDocument> builder)
    {
        builder.ToTable("ProjectDocument", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        builder.Property(x => x.Name)
               .HasConversion(ProjectDocumentNameConversion.Converter)
               .HasMaxLength(ProjectDocumentName.ValueMaxLength)
               .IsRequired();

        builder.Property(x => x.ShortDescription)
               .HasConversion(ProjectDocumentShortDescriptionConversion.Converter)
               .HasMaxLength(ProjectDocumentShortDescription.ValueMaxLength)
               .IsRequired();

        builder.Property(x => x.Origin)
               .HasConversion(ProjectDocumentOriginConversion.Converter)
               .HasMaxLength(ProjectDocumentOrigin.ValueMaxLength)
               .IsRequired();

        builder.Property(x => x.State)
               .HasConversion(EnumerationConversion<ProjectDocumentState>.Converter)
               .HasMaxLength(EnumerationConversion<ProjectDocumentState>.MaxLength)
               .IsRequired();

        builder.Property(x => x.Position).IsRequired();

        builder.ComplexProperty(x => x.LastChange, change =>
        {
            change.Property(e => e.At).HasColumnName("LastChangedAt").IsRequired();
            change.Property(e => e.UserId).HasColumnName("LastChangedByUserId").IsRequired();
        });

        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();

        // Not included automatically: a content can hold 200,000 characters, and lists do not show it
        builder.HasOne(x => x.Content)
               .WithOne()
               .HasForeignKey<ProjectDocumentContent>(ContentDocumentIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(ProjectConfiguration.DocumentProjectIdPropertyName, nameof(ProjectDocument.Name))
               .IsUnique()
               .HasDatabaseName(ProjectNameIndexName);
    }
}
