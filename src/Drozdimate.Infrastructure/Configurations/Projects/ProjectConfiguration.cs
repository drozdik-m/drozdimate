using Drozdimate.Domain.Projects;
using Drozdimate.Infrastructure.Conversions.Projects;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="Project"/> onto <c>[projects].[Project]</c>, with its members in <c>[projects].[ProjectMember]</c>.
/// </summary>
public sealed class ProjectConfiguration : IEntityTypeConfiguration<Project>
{
    /// <summary>
    /// The shadow foreign key of a member to its project; the domain does not hold it.
    /// </summary>
    public const string MemberProjectIdPropertyName = "ProjectId";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<Project> builder)
    {
        builder.ToTable("Project", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        builder.Property(x => x.Name)
               .HasConversion(ProjectNameConversion.Converter)
               .HasMaxLength(ProjectName.ValueMaxLength)
               .IsRequired();

        // Longer than NVARCHAR(4000) allows; the SQL CHECK constraint enforces ValueMaxLength
        builder.Property(x => x.Description)
               .HasConversion(ProjectDescriptionConversion.Converter)
               .HasColumnType("nvarchar(max)")
               .IsRequired();

        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();

        // Members are owned by the project and always loaded with it; there are few per project
        builder.HasMany(x => x.Members)
               .WithOne()
               .HasForeignKey(MemberProjectIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(x => x.Members)
               .UsePropertyAccessMode(PropertyAccessMode.Field)
               .AutoInclude();
    }
}
