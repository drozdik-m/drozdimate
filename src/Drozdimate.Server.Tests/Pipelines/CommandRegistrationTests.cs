using System.Reflection;
using Drozdimate.Business;
using Drozdimate.Business.Idempotency;
using Drozdimate.Business.Pipelines;
using Drozdimate.Business.Projects;
using Drozdimate.Domain.Users;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Mediator.Commands;
using MartinDrozdik.DDD.Mediator.Pipelines;
using MartinDrozdik.DDD.Mediator.Pipelines.ExceptionTranslations;
using MartinDrozdik.DDD.Mediator.Pipelines.Validations;
using MartinDrozdik.DDD.Web.Mediator.Pipelines.Saving;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Drozdimate.Server.Tests.Pipelines;

/// <summary>
/// Every command is registered with the steps it needs, in the right order. Handlers neither save nor look at idempotency keys, so a missing step would lose changes without an error.
/// </summary>
public class CommandRegistrationTests
{
    // From the outside in, as the constitution orders them
    private static readonly Type[] Order =
    [
        typeof(ValidationPipeline<>),
        typeof(ExceptionTranslationPipeline<>),
        typeof(RetryPipeline<>),
        typeof(SaveChangesPipeline<>),
        typeof(IdempotencyPipeline<,>),
    ];

    private static readonly Dictionary<Type, List<Type>> StepsByCommand = GetStepsByCommand();

    [Fact]
    public void Every_command_is_saved()
    {
        // Act
        var unsaved = CommandsWithout(typeof(SaveChangesPipeline<>));

        // Assert
        Assert.NotEmpty(StepsByCommand);
        Assert.Empty(unsaved);
    }

    [Fact]
    public void Every_command_with_a_key_takes_effect_once_and_starts_over_after_a_lost_race()
    {
        // Arrange
        var withKey = StepsByCommand.Keys
            .Where(e => e.GetProperty(nameof(IIdempotentCommand.IdempotencyKey)) is not null)
            .Select(e => e.Name)
            .ToList();

        // Act
        var notIdempotent = CommandsWithout(typeof(IdempotencyPipeline<,>));
        var notRetried = CommandsWithout(typeof(RetryPipeline<>));

        // Assert
        Assert.NotEmpty(withKey);
        Assert.Empty(StepsByCommand.Keys.Where(e => withKey.Contains(e.Name) && !e.IsAssignableTo(typeof(IIdempotentCommand))).Select(e => e.Name));
        Assert.Empty(withKey.Intersect(notIdempotent));
        Assert.Empty(withKey.Intersect(notRetried));
    }

    [Fact]
    public void Every_change_of_a_project_starts_over_after_a_lost_race_and_explains_the_last_one()
    {
        // Arrange: a new project has nobody to race against
        var changes = StepsByCommand
            .Where(e => e.Key.Namespace?.StartsWith(typeof(RenameProjectCommand).Namespace!, StringComparison.Ordinal) == true && e.Key != typeof(CreateProjectCommand))
            .ToList();

        // Act
        var unprotected = changes
            .Where(e => !e.Value.Contains(typeof(ExceptionTranslationPipeline<>)) || !e.Value.Contains(typeof(RetryPipeline<>)))
            .Select(e => e.Key.Name);

        // Assert
        Assert.NotEmpty(changes);
        Assert.Empty(unprotected);
    }

    [Fact]
    public void Every_command_with_a_key_and_a_project_gives_stored_answers_to_members_only()
    {
        // Arrange
        var onProject = StepsByCommand.Keys
            .Where(e => e.IsAssignableTo(typeof(IIdempotentCommand)) && e.GetProperty(nameof(IIdempotentProjectCommand.ProjectId)) is not null)
            .ToList();

        // Act
        var openToAnyone = onProject.Where(e => !e.IsAssignableTo(typeof(IIdempotentProjectCommand))).Select(e => e.Name);

        // Assert
        Assert.NotEmpty(onProject);
        Assert.Empty(openToAnyone);
    }

    [Fact]
    public void Steps_of_every_command_keep_the_order()
    {
        // Act
        var misordered = StepsByCommand
            .Where(e => !e.Value.SequenceEqual(e.Value.Distinct().OrderBy(step => Array.IndexOf(Order, step))))
            .Select(e => $"{e.Key.Name}: {string.Join(" > ", e.Value.Select(step => step.Name))}");
        var unknown = StepsByCommand.Values.SelectMany(e => e).Except(Order).Select(e => e.Name);

        // Assert
        Assert.Empty(misordered);
        Assert.Empty(unknown);
    }

    private static List<string> CommandsWithout(Type step)
        => [.. StepsByCommand.Where(e => !e.Value.Contains(step)).Select(e => e.Key.Name)];

    private static Dictionary<Type, List<Type>> GetStepsByCommand()
    {
        var services = new ServiceCollection();
        services.AddBusinessRequests();
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<ICurrentUser, Nobody>();

        // The steps take the context, but nothing here connects to the database
        services.AddDbContext<AppDomainContext>(options => options.UseSqlServer("Server=unused"));
        using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();

        return typeof(ServiceExtensions).Assembly.GetTypes()
            .Where(e => e is { IsClass: true, IsAbstract: false } && GetPipelineType(e) is not null)
            .ToDictionary(e => e, e => GetSteps(scope.ServiceProvider.GetService(GetPipelineType(e)!)));
    }

    private static Type? GetPipelineType(Type type)
    {
        var answered = type.GetInterfaces().SingleOrDefault(e => e.IsGenericType && e.GetGenericTypeDefinition() == typeof(ICommand<>));
        if (answered is not null)
        {
            return typeof(IPipelineBehavior<,>).MakeGenericType(type, answered.GetGenericArguments()[0]);
        }

        return type.IsAssignableTo(typeof(ICommand)) ? typeof(IPipelineBehavior<>).MakeGenericType(type) : null;
    }

    /// <summary>
    /// Reads the steps of a built pipeline, from the outside in.
    /// </summary>
    /// <remarks>
    /// The library does not expose them: its pipeline keeps them in its only field, from the inside out.
    /// </remarks>
    private static List<Type> GetSteps(object? pipeline)
    {
        if (pipeline is null)
        {
            return [];
        }

        var field = Assert.Single(pipeline.GetType().GetFields(BindingFlags.Instance | BindingFlags.NonPublic));
        var steps = Assert.IsType<IEnumerable<object>>(field.GetValue(pipeline), exactMatch: false);
        return [.. steps.Reverse().Select(GetStepKind)];
    }

    // The step of a command with an answer mostly inherits from the one of a command without an answer. Both count as the same step
    private static Type GetStepKind(object step)
    {
        var type = step.GetType();
        while (type.BaseType is { IsGenericType: true } parent)
        {
            type = parent;
        }

        return type.GetGenericTypeDefinition();
    }

    private sealed class Nobody : ICurrentUser
    {
        public Guid? UserId => null;
    }
}
