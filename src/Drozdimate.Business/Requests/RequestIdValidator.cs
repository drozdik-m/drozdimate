using FluentValidation;

namespace Drozdimate.Business.Requests;

/// <summary>
/// Validates an id-carrying request: the key must be set (non-zero, non-empty).
/// </summary>
/// <typeparam name="TRequest">Type of the request.</typeparam>
/// <typeparam name="TKey">Type of the aggregate key.</typeparam>
public class RequestIdValidator<TRequest, TKey> : AbstractValidator<TRequest>
    where TRequest : IIdRequest<TKey>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RequestIdValidator{TRequest, TKey}"/> class.
    /// </summary>
    public RequestIdValidator()
    {
        RuleFor(e => e.Id)
            .NotEmpty()
            .WithMessage("Id is required.");
    }
}
