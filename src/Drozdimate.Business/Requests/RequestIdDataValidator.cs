using FluentValidation;

namespace Drozdimate.Business.Requests;

/// <summary>
/// Validates a request carrying both an id and a payload (update commands).
/// </summary>
/// <typeparam name="TRequest">Type of the request.</typeparam>
/// <typeparam name="TKey">Type of the aggregate key.</typeparam>
/// <typeparam name="TData">Type of the payload.</typeparam>
/// <typeparam name="TDataValidator">Validator of the payload.</typeparam>
public class RequestIdDataValidator<TRequest, TKey, TData, TDataValidator> : AbstractValidator<TRequest>
    where TRequest : IIdRequest<TKey>, IDataRequest<TData>
    where TDataValidator : IValidator<TData>, new()
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RequestIdDataValidator{TRequest, TKey, TData, TDataValidator}"/> class.
    /// </summary>
    public RequestIdDataValidator()
    {
        RuleFor(e => e.Id)
            .NotEmpty()
            .WithMessage("Id is required.");
        RuleFor(e => e.Data)
            .NotNull()
            .WithMessage("Data is required.")
            .SetValidator((IValidator<TData>)new TDataValidator());
    }
}
