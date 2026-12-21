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

        try
        {
            return await RecordAsync(identity, email, displayName, cancellationToken);
        }
        catch (DbUpdateException exception) when (exception is DbUpdateConcurrencyException || SqlUniqueViolation.IsViolation(exception))
        {
            // A simultaneous sign-in of the same person saved first.
            // The retry finds that record and updates it; its e-mail check still reports an address that belongs to someone else.
            context.ChangeTracker.Clear();
        }

        try
        {
            return await RecordAsync(identity, email, displayName, cancellationToken);
        }
        catch (DbUpdateException exception) when (SqlUniqueViolation.IsViolation(exception, UserConfiguration.EmailIndexName))
        {
            throw EmailTaken();
        }
    }

    private static BusinessRuleValidationException EmailTaken()
    {
        const string message = "The e-mail address belongs to another user.";
        return new ErrorBuilder()
            .WithCode(UserErrorCodes.EmailTaken)
            .WithMessage(message)
            .WithDetail(nameof(RecordSignInRequest.Email), message)
            .BuildValidationException();
    }

    private async Task<Guid> RecordAsync(ExternalIdentity identity, EmailAddress email, DisplayName? displayName, CancellationToken cancellationToken)
    {
        // Load the person and whoever holds the e-mail address in one query.
        // Two separate reads could disagree while a simultaneous sign-in of the same person inserts its record.
        var candidates = await context.Users
            .Where(e => (e.Identity.Issuer == identity.Issuer && e.Identity.Subject == identity.Subject) || e.Email == email)
            .ToListAsync(cancellationToken);
        var user = candidates.SingleOrDefault(e => e.Identity == identity);

        // The e-mail address may belong to this person only
        if (candidates.Exists(e => e.Identity != identity))
        {
            throw EmailTaken();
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

        await context.SaveChangesAsync(cancellationToken);
        return user.Id;
    }
}
