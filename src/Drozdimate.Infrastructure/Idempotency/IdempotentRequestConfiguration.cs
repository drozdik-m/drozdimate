using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Idempotency;

/// <summary>
/// Maps <see cref="IdempotentRequest"/> onto <c>[idempotency].[IdempotentRequest]</c>.
/// </summary>
public sealed class IdempotentRequestConfiguration : IEntityTypeConfiguration<IdempotentRequest>
{
    /// <summary>
    /// The unique index that stores only one of two equal requests sent at the same moment.
    /// </summary>
    public const string UserKeyIndexName = "UX_IdempotentRequest_UserId_Key";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<IdempotentRequest> builder)
    {
        builder.ToTable("IdempotentRequest", "idempotency");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        builder.Property(x => x.Operation)
               .HasMaxLength(IdempotentRequest.OperationMaxLength)
               .IsRequired();

        builder.Property(x => x.RequestHash)
               .HasMaxLength(IdempotentRequest.RequestHashLength)
               .IsFixedLength()
               .IsRequired();

        builder.Property(x => x.Answer)
               .HasColumnType("nvarchar(max)")
               .IsRequired();

        builder.HasIndex(x => new { x.UserId, x.Key })
               .IsUnique()
               .HasDatabaseName(UserKeyIndexName);

        builder.HasIndex(x => x.CreatedAt)
               .HasDatabaseName("IX_IdempotentRequest_CreatedAt");
    }
}
