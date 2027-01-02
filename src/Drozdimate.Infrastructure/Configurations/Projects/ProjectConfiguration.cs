using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Infrastructure.Conversions.Projects;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Projects;

/// <summary>
/// Maps <see cref="Project"/> onto <c>[projects].[Project]</c>, with its members in <c>[projects].[ProjectMember]</c> and its areas in <c>[projects].[ProjectArea]</c>.
/// </summary>
public sealed class ProjectConfiguration : IEntityTypeConfiguration<Project>
{
    /// <summary>
    /// The shadow foreign key of a member to its project; the domain does not hold it.
    /// </summary>
    public const string MemberProjectIdPropertyName = "ProjectId";

    /// <summary>
    /// The shadow foreign key of an area to its project; the domain does not hold it.
    /// </summary>
    public const string AreaProjectIdPropertyName = "ProjectId";

    /// <summary>
    /// The shadow foreign key of a work breakdown to its project; the domain does not hold it.
    /// </summary>
    public const string WorkBreakdownProjectIdPropertyName = "ProjectId";

    /// <summary>
    /// The shadow foreign key of a list of boundaries to its project; the domain does not hold it.
    /// </summary>
    public const string BoundaryListProjectIdPropertyName = "ProjectId";

    /// <summary>
    /// The shadow foreign key of a list of risks to its project; the domain does not hold it.
    /// </summary>
    public const string RiskListProjectIdPropertyName = "ProjectId";

    /// <summary>
    /// The shadow foreign key of the modules and variants to their project; the domain does not hold it.
    /// </summary>
    public const string VariantPlanProjectIdPropertyName = "ProjectId";

    /// <summary>
    /// The shadow foreign key of a document to its project; the domain does not hold it.
    /// </summary>
    public const string DocumentProjectIdPropertyName = "ProjectId";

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

        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();

        // Every area change writes this column, so two area changes of one project never both succeed
        builder.Property(x => x.AreasConcurrencyToken).IsConcurrencyToken();

        // Adding, deleting and moving a document write this column, so two of them never both succeed
        builder.Property(x => x.DocumentsConcurrencyToken).IsConcurrencyToken();

        builder.ComplexProperty(x => x.EstimationSettings, settings =>
        {
            settings.Property(e => e.Correlation).HasColumnName("ItemCorrelation").HasConversion(ItemCorrelationConversion.Converter).HasPrecision(3, ItemCorrelation.MaxDecimals).IsRequired();
            settings.Property(e => e.SpreadDivisor).HasColumnName("SpreadDivisor").HasConversion(SpreadDivisorConversion.Converter).HasPrecision(2, SpreadDivisor.MaxDecimals).IsRequired();
            settings.Property(e => e.RangeConfidence).HasColumnName("RangeConfidence").HasConversion(RangeConfidenceConversion.Converter).HasPrecision(3, 0).IsRequired();
        });

        builder.Property(x => x.EstimationConcurrencyToken).IsConcurrencyToken();

        builder.Property(x => x.Warranty)
               .HasConversion(WarrantyConversion.Converter)
               .HasPrecision(3, 0)
               .IsRequired();

        builder.Property(x => x.WarrantyConcurrencyToken).IsConcurrencyToken();

        builder.Ignore(x => x.AreaShareTotal);
        builder.Ignore(x => x.HasCompleteAreaShares);

        // Members are owned by the project and always loaded with it; there are few per project
        builder.HasMany(x => x.Members)
               .WithOne()
               .HasForeignKey(MemberProjectIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(x => x.Members)
               .UsePropertyAccessMode(PropertyAccessMode.Field)
               .AutoInclude();

        // Areas are owned by the project and always loaded with it; at most Project.MaxAreas per project
        builder.HasMany(x => x.Areas)
               .WithOne()
               .HasForeignKey(AreaProjectIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        // The property returns a sorted sequence, so EF reads and fills the backing list
        builder.Navigation(x => x.Areas)
               .HasField("_areas")
               .UsePropertyAccessMode(PropertyAccessMode.Field)
               .AutoInclude();

        // Not included automatically: only work item requests and deletes need up to WorkBreakdown.MaxItems items
        builder.HasOne(x => x.WorkBreakdown)
               .WithOne()
               .HasForeignKey<WorkBreakdown>(WorkBreakdownProjectIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        // Not included automatically: only boundary requests, the context and deletes of documents need up to BoundaryList.MaxBoundaries boundaries
        builder.HasOne(x => x.BoundaryList)
               .WithOne()
               .HasForeignKey<BoundaryList>(BoundaryListProjectIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        // Not included automatically: only risk requests and deletes of what a risk can link to need up to RiskList.MaxRisks risks
        builder.HasOne(x => x.RiskList)
               .WithOne()
               .HasForeignKey<RiskList>(RiskListProjectIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        // Not included automatically: only requests that choose, change or restore a module, and the export, need it
        builder.HasOne(x => x.VariantPlan)
               .WithOne()
               .HasForeignKey<VariantPlan>(VariantPlanProjectIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.Documents)
               .WithOne()
               .HasForeignKey(DocumentProjectIdPropertyName)
               .IsRequired()
               .OnDelete(DeleteBehavior.Cascade);

        // Not included automatically: only document requests need them. Without an Include the backing list stays null
        builder.Navigation(x => x.Documents)
               .HasField("_documents")
               .UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}
