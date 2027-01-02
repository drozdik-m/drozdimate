namespace Drozdimate.Business.Seeds;

/// <summary>
/// A variant of a seeded project.
/// </summary>
/// <param name="Name">The name.</param>
/// <param name="Modules">The names of the modules it contains.</param>
internal sealed record SeedVariant(string Name, IReadOnlyList<string> Modules);
