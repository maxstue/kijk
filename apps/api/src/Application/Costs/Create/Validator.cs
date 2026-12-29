using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Costs.Create;

/// <summary>Validates new costs.</summary>
public sealed class CreateCostRequestValidator : AbstractValidator<CreateCostRequest>
{
    /// <summary>Creates the rules for new costs.</summary>
    public CreateCostRequestValidator()
    {
        RuleFor(request => request.ResourceId).NotEmpty().WithErrorCode(ErrorCodes.ValidationError);
        RuleFor(request => request.Amount)
            .GreaterThan(0).WithErrorCode(ErrorCodes.ValidationError)
            .PrecisionScale(18, 2, true).WithErrorCode(ErrorCodes.ValidationError);
        RuleFor(request => request.FirstMonth)
            .Must(date => date.Year >= 2000).WithErrorCode(ErrorCodes.ValidationError)
            .WithMessage("'FirstMonth' must be a valid month");
        RuleFor(request => request.LastMonth)
            .Must(date => date.Year < 9999).WithErrorCode(ErrorCodes.ValidationError)
            .WithMessage("'LastMonth' must be a valid month")
            .GreaterThanOrEqualTo(request => request.FirstMonth).WithErrorCode(ErrorCodes.ValidationError)
            .WithMessage("The last month must not be before the first one");
        RuleFor(request => request.Note).MaximumLength(ResourceCost.NoteMaximumLength).WithErrorCode(ErrorCodes.ValidationError);
    }
}