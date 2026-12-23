using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Meters.Create;

/// <summary>Validates new meters.</summary>
public sealed class CreateMeterRequestValidator : AbstractValidator<CreateMeterRequest>
{
    /// <summary>Creates the rules for new meters.</summary>
    public CreateMeterRequestValidator()
    {
        RuleFor(request => request.ResourceId).NotEmpty().WithErrorCode(ErrorCodes.ValidationError);
        RuleFor(request => request.Name).NotEmpty().MaximumLength(Meter.NameMaximumLength).WithErrorCode(ErrorCodes.ValidationError);
        RuleFor(request => request.Room).MaximumLength(Meter.RoomMaximumLength).WithErrorCode(ErrorCodes.ValidationError);
    }
}