using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Meters.Update;

/// <summary>Validates meter changes.</summary>
public sealed class UpdateMeterRequestValidator : AbstractValidator<UpdateMeterRequest>
{
    /// <summary>Creates the rules for meter changes.</summary>
    public UpdateMeterRequestValidator()
    {
        RuleFor(request => request.Name).MaximumLength(Meter.NameMaximumLength).WithErrorCode(ErrorCodes.ValidationError);
        RuleFor(request => request.Room).MaximumLength(Meter.RoomMaximumLength).WithErrorCode(ErrorCodes.ValidationError);
    }
}