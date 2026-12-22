using Drozdimate.Business.Api.Projects.Areas;
using Drozdimate.Business.Requests;
using Drozdimate.Domain.Projects;
using Drozdimate.Infrastructure;
using FluentValidation;
using MartinDrozdik.DDD.Errors;
using MartinDrozdik.DDD.Errors.WellKnown;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Extensions;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;

namespace Drozdimate.Business.Projects.Areas;

/// <summary>
/// Gives a project without areas its first areas at once, such as those of a template.
/// </summary>
/// <param name="ProjectId">The project id.</param>
/// <param name="UserId">The signed-in person's record id.</param>
/// <param name="Data">The areas in the order they get.</param>
/// <returns>The project's areas, with the new list version.</returns>
public record SetUpProjectAreasCommand(Guid ProjectId, Guid UserId, SetUpProjectAreasRequest Data)
    : ICommand<ProjectAreasModel>, IValidatedMessage<SetUpProjectAreasCommand>, IIdRequest<Guid>, IDataRequest<SetUpProjectAreasRequest>
{
    /// <inheritdoc />
    Guid IIdRequest<Guid>.Id => ProjectId;

    /// <inheritdoc />
    public AbstractValidator<SetUpProjectAreasCommand> Validator
        => new RequestIdDataValidator<SetUpProjectAreasCommand, Guid, SetUpProjectAreasRequest, SetUpProjectAreasRequestValidator>();
}

/// <summary>
/// Handles <see cref="SetUpProjectAreasCommand"/>.
/// </summary>
/// <param name="context">The domain context.</param>
public class SetUpProjectAreasCommandHandler(AppDomainContext context) : ICommandHandler<SetUpProjectAreasCommand, ProjectAreasModel>
{
    /// <inheritdoc />
    /// <exception cref="BusinessNotFoundException">No such project, or the person is not a member.</exception>
    /// <exception cref="BusinessRuleValidationException">No areas, too many, two with the same name, or a value that breaks its rule, under <c>Areas[i].&lt;Field&gt;</c>.</exception>
    /// <exception cref="BusinessConflictException">The project already has areas, or another area change was saved at the same moment.</exception>
    public async Task<ProjectAreasModel> HandleAsync(SetUpProjectAreasCommand command, CancellationToken cancellationToken)
    {
        var project = await ProjectLoading.LoadForMemberAsync(context, command.ProjectId, command.UserId, cancellationToken);

        var definitions = command.Data.Areas.Select(ToDefinition).ToList();
        project.SetUpAreas(definitions);
        await ProjectLoading.SaveAreasAsync(context, cancellationToken);

        return ProjectAreaMapping.ToModel(project);
    }

    /// <summary>
    /// Builds the content of entry <paramref name="index"/>, with the entry's index in the detail key of a value error.
    /// </summary>
    /// <param name="request">The entry.</param>
    /// <param name="index">The entry's index in the request.</param>
    /// <returns>The checked content.</returns>
    /// <exception cref="BusinessRuleValidationException">A value breaks its rule; the detail key is <c>Areas[index].&lt;Field&gt;</c>.</exception>
    private static ProjectAreaDefinition ToDefinition(ProjectAreaContentRequest request, int index)
    {
        try
        {
            return ProjectAreaMapping.ToDefinition(request);
        }
        catch (BusinessRuleValidationException exception)
        {
            // The value objects key their errors by field, as a form sends one area. A set-up sends many, so the key gets the entry's index.
            // The value objects always set a code; the fallback satisfies the nullable type
            throw new ErrorBuilder()
                .WithCode(exception.Code ?? ErrorCodes.InvalidObject)
                .WithMessage(exception.Message)
                .WithDetails(exception.Details.Select(d => new ErrorDetail($"{nameof(SetUpProjectAreasRequest.Areas)}[{index}].{d.Key}", d.Value)))
                .WithCause(exception)
                .BuildValidationException();
        }
    }
}
