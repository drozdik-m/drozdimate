using Drozdimate.Domain.Projects;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="ProjectMember"/> onto <c>[projects].[ProjectMember]</c>.
/// </summary>
/// <remarks>
/// The foreign key to <c>[users].[User]</c> exists in SQL only: the Projects module refers to users by id and does not navigate to them.
/// </remarks>
public sealed class ProjectMemberConfiguration : IEntityTypeConfiguration<ProjectMember>
{
    /// <summary>
    /// The unique index that keeps a user a member of a project at most once.
    /// </summary>
    public const string ProjectUserIndexName = "UX_ProjectMember_ProjectId_UserId";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<ProjectMember> builder)
    {
        builder.ToTable("ProjectMember", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        builder.Property(x => x.UserId).IsRequired();

        builder.HasIndex(ProjectConfiguration.MemberProjectIdPropertyName, nameof(ProjectMember.UserId))
               .IsUnique()
               .HasDatabaseName(ProjectUserIndexName);

        builder.HasIndex(x => x.UserId)
               .HasDatabaseName("IX_ProjectMember_UserId");
    }
}
