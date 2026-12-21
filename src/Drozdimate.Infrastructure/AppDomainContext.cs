using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Users;
using MartinDrozdik.DDD.Web.Databases;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace Drozdimate.Infrastructure;

/// <summary>
/// The EF Core context of the domain, mapped onto the schema owned by the <c>db/DrozdimateDb</c> SQL project.
/// </summary>
/// <remarks>
/// The schema is published by a person from the SQL project, never created or migrated through this context.
/// </remarks>
/// <param name="options">The options of the context.</param>
/// <param name="timeProvider">The clock the audit columns are stamped from.</param>
public class AppDomainContext(DbContextOptions<AppDomainContext> options, TimeProvider timeProvider)
    : DddDbContext(options)
{
    private const string CreatedAtPropertyName = "CreatedAt";
    private const string UpdatedAtPropertyName = "UpdatedAt";

    /// <summary>
    /// Gets the people who have signed in.
    /// </summary>
    public DbSet<User> Users => Set<User>();

    /// <summary>
    /// Gets the projects, each with its members.
    /// </summary>
    public DbSet<Project> Projects => Set<Project>();

    /// <inheritdoc />
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDomainContext).Assembly);

        // Audit columns exist on every aggregate table but not in the domain model
        foreach (var entityType in modelBuilder.Model.GetAggregateRoots().Select(e => e.ClrType))
        {
            modelBuilder.Entity(entityType)
                        .Property<DateTimeOffset>(CreatedAtPropertyName);

            modelBuilder.Entity(entityType)
                        .Property<DateTimeOffset>(UpdatedAtPropertyName);
        }
    }

    /// <inheritdoc />
    protected override void OnAggregatesSave(IEnumerable<EntityEntry> entityEntries)
    {
        base.OnAggregatesSave(entityEntries);

        var now = timeProvider.GetUtcNow();
        foreach (var entry in entityEntries.Where(e => e.State == EntityState.Added))
        {
            entry.Property(CreatedAtPropertyName).CurrentValue = now;
            entry.Property(UpdatedAtPropertyName).CurrentValue = now;
        }

        foreach (var entry in entityEntries.Where(e => e.State == EntityState.Modified))
        {
            entry.Property(UpdatedAtPropertyName).CurrentValue = now;
        }
    }
}
