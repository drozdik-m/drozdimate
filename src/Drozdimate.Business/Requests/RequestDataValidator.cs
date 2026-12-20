using FluentValidation;

namespace Drozdimate.Business.Requests;

/// <summary>
/// Validates a data-carrying request: the payload must be present and pass its own validator.
/// </summary>
/// <typeparam name="TRequest">Type of the request.</typeparam>
/// <typeparam name="TData">Type of the payload.</typeparam>
/// <typeparam name="TDataValidator">Validator of the payload.</typeparam>
public class RequestDataValidator<TRequest, TData, TDataValidator> : AbstractValidator<TRequest>
    where TRequest : IDataRequest<TData>
    where TDataValidator : IValidator<TData>, new()
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RequestDataValidator{TRequest, TData, TDataValidator}"/> class.
    /// </summary>
    public RequestDataValidator()
    {
        RuleFor(e => e.Data)
            .NotNull()
            .WithMessage("Data is required.")
            .SetValidator((IValidator<TData>)new TDataValidator());
    }
}
