using Kijk.Application.Costs.Shared;

namespace Kijk.Application.Costs.Update;

/// <summary>Validates changes of costs.</summary>
public sealed class UpdateCostRequestValidator : AbstractValidator<UpdateCostRequest>
{
    /// <summary>Creates the rules for changes of costs.</summary>
    public UpdateCostRequestValidator() => Include(new CostValuesValidator());
}