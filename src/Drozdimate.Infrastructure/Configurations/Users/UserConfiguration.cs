using Drozdimate.Domain.Users;
using Drozdimate.Infrastructure.Conversions.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Drozdimate.Infrastructure.Configurations.Users;

/// <summary>
/// Maps <see cref="User"/> onto <c>[users].[User]</c>.
/// </summary>
public sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    /// <summary>
    /// The unique index on issuer + subject, which guards against duplicate records from simultaneous first sign-ins.
    /// </summary>
    public const string IdentityIndexName = "UX_User_Issuer_Subject";

    /// <summary>
    /// The unique index on e-mail, the backstop for e-mail uniqueness.
    /// </summary>
    public const string EmailIndexName = "UX_User_Email";

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("User", "users");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        // Multi-value value object: complex property mapped to the Issuer and Subject columns
        builder.ComplexProperty(x => x.Identity, identity =>
        {
            identity.Property(i => i.Issuer).HasColumnName("Issuer").HasMaxLength(ExternalIdentity.IssuerMaxLength).IsRequired();
            identity.Property(i => i.Subject).HasColumnName("Subject").HasMaxLength(ExternalIdentity.SubjectMaxLength).IsRequired();
        });

        builder.Property(x => x.Email)
               .HasConversion(EmailAddressConversion.Converter)
               .HasMaxLength(EmailAddress.ValueMaxLength)
               .IsRequired();

        builder.Property(x => x.DisplayName)
               .HasConversion(DisplayNameConversion.ConverterNullable)
               .HasMaxLength(DisplayName.ValueMaxLength)
               .IsRequired(false);

        builder.Property(x => x.FirstSignInAt).IsRequired();
        builder.Property(x => x.LastSignInAt).IsRequired();

        builder.Property(x => x.ConcurrencyToken).IsConcurrencyToken();
    }
}
