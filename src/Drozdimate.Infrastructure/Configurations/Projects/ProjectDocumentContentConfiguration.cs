using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Infrastructure.Conversions.Projects;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="ProjectDocumentContent"/> onto <c>[projects].[ProjectDocumentContent]</c>.
/// </summary>
public sealed class ProjectDocumentContentConfiguration : IEntityTypeConfiguration<ProjectDocumentContent>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<ProjectDocumentContent> builder)
    {
        builder.ToTable("ProjectDocumentContent", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        // Longer than NVARCHAR(4000) allows; the SQL CHECK constraint enforces ValueMaxLength
        builder.Property(x => x.Text)
               .HasConversion(ProjectDocumentTextConversion.Converter)
               .HasColumnType("nvarchar(max)")
               .IsRequired();

        builder.HasIndex(ProjectDocumentConfiguration.ContentDocumentIdPropertyName)
               .IsUnique()
               .HasDatabaseName("UX_ProjectDocumentContent_DocumentId");
    }
}
