using Drozdimate.Domain.Projects.Variants;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="ProjectVariantModule"/> onto <c>[projects].[ProjectVariantModule]</c>.
/// </summary>
public sealed class ProjectVariantModuleConfiguration : IEntityTypeConfiguration<ProjectVariantModule>
{
    /// <summary>
    /// The unique index that keeps a module once per variant.
    /// </summary>
    public const string VariantModuleIndexName = "UX_ProjectVariantModule_VariantId_ModuleId";

    /// <summary>
    /// The foreign key of the module.
    /// </summary>
    public const string ModuleForeignKeyName = "FK_ProjectVariantModule_ProjectModule_ModuleId";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<ProjectVariantModule> builder)
    {
        builder.ToTable("ProjectVariantModule", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        // Tells EF to remove a module from its variants before it deletes the module.
        // The database has no cascade here, because SQL Server refuses a second path from a plan to these rows (error 1785)
        builder.HasOne<ProjectModule>()
               .WithMany()
               .HasForeignKey(x => x.ModuleId)
               .IsRequired()
               .OnDelete(DeleteBehavior.ClientNoAction);

        builder.HasIndex(ProjectVariantConfiguration.VariantIdPropertyName, nameof(ProjectVariantModule.ModuleId))
               .IsUnique()
               .HasDatabaseName(VariantModuleIndexName);
    }
}
