using Kijk.Application.Costs.Shared;
using Kijk.Shared;

namespace Kijk.Application.Costs.Create;

/// <summary>Validates new costs.</summary>
public sealed class CreateCostRequestValidator : AbstractValidator<CreateCostRequest>
{
    /// <summary>Creates the rules for new costs.</summary>
    public CreateCostRequestValidator()
    {
        RuleFor(request => request.ResourceId).NotEmpty().WithErrorCode(ErrorCodes.ValidationError);
        Include(new CostValuesValidator());
    }
}