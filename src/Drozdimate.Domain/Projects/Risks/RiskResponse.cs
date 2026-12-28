using MartinDrozdik.DDD.Enumerations;

namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// What the team does about a risk. It never changes a number.
/// </summary>
/// <param name="name">The name the response is stored under.</param>
public sealed class RiskResponse(EnumerationName name) : StaticEnumeration<RiskResponse>(name)
{
    /// <summary>
    /// Change the plan so that it cannot happen.
    /// </summary>
    public static readonly RiskResponse Avoid = new(new EnumerationName("avoid"));

    /// <summary>
    /// Make it less likely or less harmful.
    /// </summary>
    public static readonly RiskResponse Reduce = new(new EnumerationName("reduce"));

    /// <summary>
    /// Let someone else carry it, such as a supplier or the client.
    /// </summary>
    public static readonly RiskResponse Transfer = new(new EnumerationName("transfer"));

    /// <summary>
    /// Do nothing now and live with it if it happens.
    /// </summary>
    public static readonly RiskResponse Accept = new(new EnumerationName("accept"));
}
