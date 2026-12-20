namespace Drozdimate.Business.Requests;

/// <summary>
/// A request identifying a single aggregate by its key (get, update and delete).
/// </summary>
/// <typeparam name="TKey">Type of the aggregate key.</typeparam>
public interface IIdRequest<out TKey>
{
    /// <summary>
    /// Gets the key of the aggregate the request targets.
    /// </summary>
    TKey Id { get; }
}
