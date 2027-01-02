namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Stable error codes of modules, variants and assignments that callers react to, sent as the <c>code</c> of the problem details.
/// </summary>
/// <remarks>
/// They repeat the domain's codes, which the API contracts cannot reference. An unknown module, variant or entry in the path answers 404 without a code of its own.
/// </remarks>
public static class ProjectVariantErrorCodes
{
    /// <summary>
    /// The name of a module is empty after trimming. The message is under <c>Name</c>.
    /// </summary>
    public const string ModuleNameEmpty = "ModuleNameEmpty";

    /// <summary>
    /// The name of a module is longer than <see cref="ProjectModuleLimits.NameMaxLength"/>. The message is under <c>Name</c>.
    /// </summary>
    public const string ModuleNameTooLong = "ModuleNameTooLong";

    /// <summary>
    /// The description is longer than <see cref="ProjectModuleLimits.DescriptionMaxLength"/>. The message is under <c>Description</c>.
    /// </summary>
    public const string ModuleDescriptionTooLong = "ModuleDescriptionTooLong";

    /// <summary>
    /// Another module of the project has the name, in any letter case. The message is under <c>Name</c>.
    /// </summary>
    public const string ModuleNameTaken = "ModuleNameTaken";

    /// <summary>
    /// The project would have more than <see cref="ProjectModuleLimits.MaxModules"/> modules.
    /// </summary>
    public const string ModuleLimitReached = "ModuleLimitReached";

    /// <summary>
    /// The chosen module is not one of the project. The message is under <c>ModuleId</c>.
    /// </summary>
    public const string ModuleNotFound = "ModuleNotFound";

    /// <summary>
    /// Someone changed the name, the description or the color of the module since the caller loaded the version it sent. Answered with 409 Conflict.
    /// </summary>
    public const string ModuleChanged = "ModuleChanged";

    /// <summary>
    /// The module a move names as the neighbor is no longer there. Answered with 409 Conflict.
    /// </summary>
    public const string ModuleMoveTargetChanged = "ModuleMoveTargetChanged";

    /// <summary>
    /// More entries have the module than the caller saw when it asked for the delete. Answered with 409 Conflict.
    /// </summary>
    public const string ModuleEntriesChanged = "ModuleEntriesChanged";

    /// <summary>
    /// The name of a variant is empty after trimming. The message is under <c>Name</c>.
    /// </summary>
    public const string VariantNameEmpty = "VariantNameEmpty";

    /// <summary>
    /// The name of a variant is longer than <see cref="ProjectVariantLimits.NameMaxLength"/>. The message is under <c>Name</c>.
    /// </summary>
    public const string VariantNameTooLong = "VariantNameTooLong";

    /// <summary>
    /// Another variant of the project has the name, in any letter case. The message is under <c>Name</c>.
    /// </summary>
    public const string VariantNameTaken = "VariantNameTaken";

    /// <summary>
    /// The project would have more than <see cref="ProjectVariantLimits.MaxVariants"/> variants.
    /// </summary>
    public const string VariantLimitReached = "VariantLimitReached";

    /// <summary>
    /// Someone renamed the variant since the caller loaded the version it sent. Answered with 409 Conflict.
    /// </summary>
    public const string VariantChanged = "VariantChanged";

    /// <summary>
    /// The variant a move names as the neighbor is no longer there. Answered with 409 Conflict.
    /// </summary>
    public const string VariantMoveTargetChanged = "VariantMoveTargetChanged";

    /// <summary>
    /// Someone changed the module of the work item, risk or boundary since the caller loaded the version it sent. Answered with 409 Conflict.
    /// </summary>
    public const string EntryModuleChanged = "EntryModuleChanged";

    /// <summary>
    /// The work item follows the module of an item above it. Answered with 409 Conflict.
    /// </summary>
    public const string WorkItemFollowsModule = "WorkItemFollowsModule";

    /// <summary>
    /// The risk follows the module of its work item. Answered with 409 Conflict.
    /// </summary>
    public const string RiskFollowsWorkItem = "RiskFollowsWorkItem";

    /// <summary>
    /// The export was asked for a variant that the project does not have.
    /// </summary>
    public const string ExportVariantNotFound = "ExportVariantNotFound";
}
