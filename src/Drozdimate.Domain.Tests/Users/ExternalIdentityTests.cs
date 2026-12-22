using Drozdimate.Domain.Users;
using MartinDrozdik.DDD.Errors.WellKnown;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Users;

public class ExternalIdentityTests
{
    private const string Issuer = "http://localhost:8180/realms/drozdimate";

    [Fact]
    public void Create_keeps_issuer_and_subject_exactly_as_sent()
    {
        // Arrange
        const string subject = "  Ab-12_c  ";

        // Act
        var identity = ExternalIdentity.Create(Issuer, subject);

        // Assert
        Assert.Equal(Issuer, identity.Issuer);
        Assert.Equal(subject, identity.Subject);
    }

    [Fact]
    public void Create_accepts_values_at_the_maximum_lengths()
    {
        // Arrange
        var issuer = "https://idp.test/" + new string('a', ExternalIdentity.IssuerMaxLength - "https://idp.test/".Length);
        var subject = new string('s', ExternalIdentity.SubjectMaxLength);

        // Act
        var identity = ExternalIdentity.Create(issuer, subject);

        // Assert
        Assert.Equal(ExternalIdentity.IssuerMaxLength, identity.Issuer.Length);
        Assert.Equal(ExternalIdentity.SubjectMaxLength, identity.Subject.Length);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_rejects_an_empty_issuer(string? issuer)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ExternalIdentity.Create(issuer, "subject"));

        // Assert
        Assert.Equal(ErrorCodes.InvalidObject.Key, exception.Code?.Key);
        Assert.Equal(["The identity provider sent no issuer."], exception.DetailsDictionary[nameof(ExternalIdentity.Issuer)]);
    }

    [Theory]
    [InlineData("not-a-uri")]
    [InlineData("/realms/drozdimate")]
    [InlineData("file:///realms/drozdimate")]
    public void Create_rejects_an_issuer_that_is_not_an_absolute_http_uri(string issuer)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ExternalIdentity.Create(issuer, "subject"));

        // Assert
        Assert.Equal(ErrorCodes.InvalidObject.Key, exception.Code?.Key);
        Assert.Equal(["The issuer must be an absolute HTTP or HTTPS URI."], exception.DetailsDictionary[nameof(ExternalIdentity.Issuer)]);
    }

    [Fact]
    public void Create_rejects_a_too_long_issuer()
    {
        // Arrange
        var issuer = "https://idp.test/" + new string('a', ExternalIdentity.IssuerMaxLength);

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ExternalIdentity.Create(issuer, "subject"));

        // Assert
        Assert.Equal(ErrorCodes.InvalidObject.Key, exception.Code?.Key);
        Assert.Equal([$"The issuer cannot be longer than {ExternalIdentity.IssuerMaxLength} characters."], exception.DetailsDictionary[nameof(ExternalIdentity.Issuer)]);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_rejects_an_empty_subject(string? subject)
    {
        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ExternalIdentity.Create(Issuer, subject));

        // Assert
        Assert.Equal(ErrorCodes.InvalidObject.Key, exception.Code?.Key);
        Assert.Equal(["The identity provider sent no subject."], exception.DetailsDictionary[nameof(ExternalIdentity.Subject)]);
    }

    [Fact]
    public void Create_rejects_a_too_long_subject()
    {
        // Arrange
        var subject = new string('s', ExternalIdentity.SubjectMaxLength + 1);

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => ExternalIdentity.Create(Issuer, subject));

        // Assert
        Assert.Equal(ErrorCodes.InvalidObject.Key, exception.Code?.Key);
        Assert.Equal([$"The subject cannot be longer than {ExternalIdentity.SubjectMaxLength} characters."], exception.DetailsDictionary[nameof(ExternalIdentity.Subject)]);
    }

    [Fact]
    public void Equality_is_case_sensitive_on_both_parts()
    {
        // Arrange
        var a = ExternalIdentity.Create(Issuer, "AbC");
        var b = ExternalIdentity.Create(Issuer, "AbC");
        var differentSubjectCase = ExternalIdentity.Create(Issuer, "abc");
        var differentIssuerCase = ExternalIdentity.Create(Issuer.ToUpperInvariant(), "AbC");

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, differentSubjectCase);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, differentSubjectCase);
        Assert.NotEqual(a, differentIssuerCase);
    }
}
