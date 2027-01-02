using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Infrastructure.Conversions;
using Drozdimate.Infrastructure.Conversions.Projects;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="ProjectRisk"/> onto <c>[projects].[ProjectRisk]</c>.
/// </summary>
/// <remarks>
/// As for areas, no unique index covers the position: a move rewrites positions one row at a time, which would pass through duplicates.
/// </remarks>
public sealed class ProjectRiskConfiguration : IEntityTypeConfiguration<ProjectRisk>
{
    /// <summary>
    /// The foreign key of the linked work item. A save breaks it when someone else deleted the item, or linked a risk to an item being deleted.
    /// </summary>
    public const string WorkItemForeignKeyName = "FK_ProjectRisk_ProjectWorkItem_WorkItemId";

    /// <summary>
    /// The foreign key of the linked boundary. A save breaks it in the same cases as <see cref="WorkItemForeignKeyName"/>.
    /// </summary>
    public const string BoundaryForeignKeyName = "FK_ProjectRisk_ProjectBoundary_BoundaryId";

    /// <summary>
    /// The foreign key of the own module. A save breaks it when someone else deleted the module, or assigned a risk to a module being deleted.
    /// </summary>
    public const string ModuleForeignKeyName = "FK_ProjectRisk_ProjectModule_ModuleId";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<ProjectRisk> builder)
    {
        builder.ToTable("ProjectRisk", "projects");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        builder.Property(x => x.Position).IsRequired();

        builder.Property(x => x.Text)
               .HasConversion(RiskTextConversion.Converter)
               .HasMaxLength(RiskText.ValueMaxLength)
               .IsRequired();

        // Longer than NVARCHAR(4000) allows; the SQL CHECK constraint enforces ValueMaxLength
        builder.Property(x => x.Description)
               .HasConversion(RiskDescriptionConversion.Converter)
               .HasColumnType("nvarchar(max)")
               .IsRequired();

        // Optional multi-value value object: both columns are NULL when the risk is not rated
        builder.ComplexProperty(x => x.Rating, rating =>
        {
            rating.IsRequired(false);
            rating.Ignore(e => e.Level);
            rating.Property(e => e.Likelihood)
                  .HasColumnName("Likelihood")
                  .HasConversion(EnumerationConversion<RiskLikelihood>.Converter)
                  .HasMaxLength(EnumerationConversion<RiskLikelihood>.MaxLength)
                  .IsRequired();
            rating.Property(e => e.Impact)
                  .HasColumnName("Impact")
                  .HasConversion(EnumerationConversion<RiskImpact>.Converter)
                  .HasMaxLength(EnumerationConversion<RiskImpact>.MaxLength)
                  .IsRequired();
        });

        builder.Property(x => x.ImpactMh)
               .HasConversion(RiskImpactMhConversion.ConverterNullable)
               .HasPrecision(7, RiskImpactMh.MaxDecimals)
               .IsRequired(false);

        builder.Property(x => x.Response)
               .HasConversion(EnumerationConversion<RiskResponse>.ConverterNullable)
               .HasMaxLength(EnumerationConversion<RiskResponse>.MaxLength)
               .IsRequired(false);

        // As long as the description
        builder.Property(x => x.ResponseNote)
               .HasConversion(RiskResponseNoteConversion.Converter)
               .HasColumnType("nvarchar(max)")
               .IsRequired();

        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();

        // The two relationships tell EF to write a cleared link, or to delete the risk, before it deletes the linked entry.
        // The database has no cascade here, because SQL Server refuses a second path from a project to its risks (error 1785)
        builder.HasOne<ProjectWorkItem>()
               .WithMany()
               .HasForeignKey(x => x.WorkItemId)
               .IsRequired(false)
               .OnDelete(DeleteBehavior.ClientNoAction);

        builder.HasOne<ProjectBoundary>()
               .WithMany()
               .HasForeignKey(x => x.BoundaryId)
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
