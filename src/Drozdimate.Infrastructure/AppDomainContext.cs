using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Users;
using Drozdimate.Infrastructure.Idempotency;
using MartinDrozdik.DDD.Web.Databases;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace Drozdimate.Infrastructure;

/// <summary>
/// The EF Core context of the domain, mapped onto the schema owned by the <c>db/DrozdimateDb</c> SQL project.
/// </summary>
/// <remarks>
/// The schema is published by a person from the SQL project, never created or migrated through this context.
/// Queries see only the projects <paramref name="currentUser"/> is a member of (<see cref="MembershipFilterName"/>), and none when nobody is signed in.
/// The parts of a project have no filter of their own, so they have no set here either and are read through their project.
/// </remarks>
/// <param name="options">The options of the context.</param>
/// <param name="timeProvider">The clock the audit columns are stamped from.</param>
/// <param name="currentUser">The person the queries are made for.</param>
public class AppDomainContext(DbContextOptions<AppDomainContext> options, TimeProvider timeProvider, ICurrentUser currentUser)
    : DddDbContext(options)
{
    /// <summary>
    /// The query filter that hides the projects the current person is not a member of.
    /// </summary>
    public const string MembershipFilterName = "ProjectMembership";

    private const string CreatedAtPropertyName = "CreatedAt";
    private const string UpdatedAtPropertyName = "UpdatedAt";

    // RS0030 bans Set, because it reaches entities that have no filter. The sets below are what it asks to use instead
#pragma warning disable RS0030

    /// <summary>
    /// Gets the people who have signed in.
    /// </summary>
    public DbSet<User> Users => Set<User>();

    /// <summary>
    /// Gets the projects the current person is a member of, each with its members.
    /// </summary>
    public DbSet<Project> Projects => Set<Project>();

    /// <summary>
    /// Gets the stored answers of changes, of all people. Whoever reads an answer for a person compares <see cref="IdempotentRequest.UserId"/>.
    /// </summary>
    public DbSet<IdempotentRequest> IdempotentRequests => Set<IdempotentRequest>();

#pragma warning restore RS0030

    // A property of the context, so EF reads it anew for every query instead of storing the first person in the shared model
    private Guid? CurrentUserId => currentUser.UserId;

    /// <inheritdoc />
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDomainContext).Assembly);

        // Defined here rather than in the configuration, because it depends on the context instance
        modelBuilder.Entity<Project>()
                    .HasQueryFilter(MembershipFilterName, project => project.Members.Any(member => member.UserId == CurrentUserId));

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
