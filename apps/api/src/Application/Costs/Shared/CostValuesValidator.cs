using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Costs.Shared;

/// <summary>Validates the values of new and changed costs.</summary>
public sealed class CostValuesValidator : AbstractValidator<ICostValues>
{
    /// <summary>Creates the rules for cost values.</summary>
    public CostValuesValidator()
    {
        RuleFor(values => values.Amount)
            .GreaterThan(0).WithErrorCode(ErrorCodes.ValidationError)
            .PrecisionScale(18, 2, true).WithErrorCode(ErrorCodes.ValidationError);
        RuleFor(values => values.FirstMonth)
            .Must(date => date.Year >= 2000).WithErrorCode(ErrorCodes.ValidationError)
            .WithMessage("'FirstMonth' must be a valid month");
        RuleFor(values => values.LastMonth)
            .Must(date => date.Year < 9999).WithErrorCode(ErrorCodes.ValidationError)
            .WithMessage("'LastMonth' must be a valid month")
            .GreaterThanOrEqualTo(values => values.FirstMonth).WithErrorCode(ErrorCodes.ValidationError)
            .WithMessage("The last month must not be before the first one");
        RuleFor(values => values.Note).MaximumLength(ResourceCost.NoteMaximumLength).WithErrorCode(ErrorCodes.ValidationError);
    }
}