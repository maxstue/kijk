using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Todos.Shared;

/// <summary>What the requests for creating and changing a todo have in common.</summary>
public interface ITodoRequest
{
    /// <summary>Gets what is to be done.</summary>
    string Name { get; }

    /// <summary>Gets the next date.</summary>
    DateOnly DueOn { get; }

    /// <summary>Gets the repetition, or <see langword="null" /> for a single date.</summary>
    TodoRepeat? Repeat { get; }

    /// <summary>Gets the members who take turns.</summary>
    IReadOnlyList<Guid> AssigneeIds { get; }

    /// <summary>Gets the settings for the entity.</summary>
    TodoSettings ToSettings() => new(Name.Trim(), DueOn, Repeat?.Interval, Repeat?.Unit, AssigneeIds);
}

/// <summary>The shared rules for creating and changing todos.</summary>
/// <typeparam name="TRequest">The request.</typeparam>
public abstract class TodoRequestValidator<TRequest> : AbstractValidator<TRequest> where TRequest : ITodoRequest
{
    private static readonly DateOnly EarliestDate = new(2000, 1, 1);
    private static readonly DateOnly LatestDate = new(2100, 12, 31);

    /// <summary>Creates the shared rules.</summary>
    protected TodoRequestValidator()
    {
        RuleFor(request => request.Name)
            .NotEmpty().WithErrorCode(ErrorCodes.ValidationError)
            .MaximumLength(Todo.NameMaxLength).WithErrorCode(ErrorCodes.ValidationError);
        RuleFor(request => request.DueOn)
            .InclusiveBetween(EarliestDate, LatestDate).WithErrorCode(ErrorCodes.ValidationError);
        RuleFor(request => request.Repeat!.Interval)
            .InclusiveBetween(1, Todo.MaxRepeatInterval).WithErrorCode(ErrorCodes.ValidationError)
            .When(request => request.Repeat is not null);
        RuleFor(request => request.Repeat!.Unit)
            .IsInEnum().WithErrorCode(ErrorCodes.ValidationError)
            .When(request => request.Repeat is not null);
        RuleFor(request => request.AssigneeIds)
            .NotNull().WithErrorCode(ErrorCodes.ValidationError)
            .Must(ids => ids is null || ids.Distinct().Count() == ids.Count)
            .WithMessage("Every person can be assigned only once").WithErrorCode(ErrorCodes.ValidationError);
    }
}