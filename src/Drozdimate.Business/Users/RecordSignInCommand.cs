using Drozdimate.Business.Api.Users;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Users;
using Drozdimate.Infrastructure;
using Drozdimate.Infrastructure.Configurations.Users;
using Drozdimate.Infrastructure.Databases;
using FluentValidation;
using MartinDrozdik.DDD.Errors;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Extensions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Business.Users;

/// <summary>
/// Records a completed sign-in: creates the person's record the first time, updates it afterwards.
/// </summary>
/// <param name="Data">What the validated ID token says about the person.</param>
/// <returns>The id of the person's record.</returns>
public record RecordSignInCommand(RecordSignInRequest Data)
    : ICommand<Guid>, IValidatedMessage<RecordSignInCommand>, IDataRequest<RecordSignInRequest>
{
    /// <inheritdoc />
    public AbstractValidator<RecordSignInCommand> Validator
        => new RequestDataValidator<RecordSignInCommand, RecordSignInRequest, RecordSignInRequestValidator>();
}

/// <summary>
/// Handles <see cref="RecordSignInCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
/// <param name="timeProvider">The clock the sign-in time comes from.</param>
public class RecordSignInCommandHandler(AppDomainContext context, TimeProvider timeProvider)
    : ICommandHandler<RecordSignInCommand, Guid>
{
    /// <inheritdoc />
    public async Task<Guid> HandleAsync(RecordSignInCommand command, CancellationToken cancellationToken)
    {
        var identity = ExternalIdentity.Create(command.Data.Issuer, command.Data.Subject);
        var email = EmailAddress.CreateOrThrow(command.Data.Email);
        var displayName = DisplayName.CreateOptional(command.Data.DisplayName);

        // Load the person and whoever holds the e-mail address in one query.
        // Two separate reads could disagree while a simultaneous sign-in of the same person inserts its record.
        var candidates = await context.Users
            .Where(e => (e.Identity.Issuer == identity.Issuer && e.Identity.Subject == identity.Subject) || e.Email == email)
            .ToListAsync(cancellationToken);
        var user = candidates.SingleOrDefault(e => e.Identity == identity);

        // The e-mail address may belong to this person only
        if (candidates.Exists(e => e.Identity != identity))
        {
            throw EmailTakenException();
        }

        // Create or update
        var now = timeProvider.GetUtcNow();
        if (user is not null)
        {
            user.RecordSignIn(email, displayName, now);
        }
        else
        {
            user = User.Register(identity, email, displayName, now);
            context.Users.Add(user);
        }

        return user.Id;
    }

    /// <summary>
    /// Tells whether a simultaneous sign-in saved first.
    /// </summary>
    /// <remarks>
    /// When it was the same person, the next attempt finds that record and updates it. Its e-mail check still reports an address that belongs to someone else.
    /// </remarks>
    /// <param name="exception">The exception of the save.</param>
    /// <returns><see langword="true"/> when the sign-in may run again.</returns>
    internal static bool IsLostRace(Exception exception)
        => exception is DbUpdateConcurrencyException || (exception is DbUpdateException update && SqlUniqueViolation.IsViolation(update));

    /// <summary>
    /// Tells whether the database refused the e-mail address because another person has it.
    /// </summary>
    /// <param name="exception">The exception of the save.</param>
    /// <returns><see langword="true"/> when the address is taken.</returns>
    internal static bool IsEmailTaken(Exception exception)
        => exception is DbUpdateException update && SqlUniqueViolation.IsViolation(update, UserConfiguration.EmailIndexName);

    /// <summary>
    /// The error for an e-mail address that belongs to another person.
    /// </summary>
    /// <param name="cause">The database's exception, when the database refused the address.</param>
    /// <returns>The exception, with code <see cref="UserErrorCodes.EmailTaken"/> and a detail for the address.</returns>
    internal static BusinessRuleValidationException EmailTakenException(Exception? cause = null)
    {
        const string message = "The e-mail address belongs to another user.";
        var builder = new ErrorBuilder()
            .WithCode(UserErrorCodes.EmailTaken)
            .WithMessage(message)
            .WithDetail(nameof(RecordSignInRequest.Email), message);
        if (cause is not null)
        {
            builder.WithCause(cause);
        }

        return builder.BuildValidationException();
    }
}
