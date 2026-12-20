namespace Drozdimate.Business.Requests;

/// <summary>
/// A request carrying a payload to validate (create and update commands).
/// </summary>
/// <typeparam name="TData">Type of the payload.</typeparam>
public interface IDataRequest<out TData>
{
    /// <summary>
    /// Gets the payload of the request.
    /// </summary>
    TData Data { get; }
}
