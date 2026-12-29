using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Todos.Update;

/// <summary>Validates requests for changed todos.</summary>
public sealed class UpdateTodoValidator : AbstractValidator<UpdateTodoRequest>
{
    private static readonly DateOnly EarliestDate = new(2000, 1, 1);
    private static readonly DateOnly LatestDate = new(2100, 12, 31);

    /// <summary>Creates the rules for changed todos.</summary>
    public UpdateTodoValidator()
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