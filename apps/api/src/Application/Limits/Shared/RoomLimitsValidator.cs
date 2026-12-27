using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Limits.Shared;

/// <summary>Validates the room limits of a consumption limit.</summary>
internal sealed class RoomLimitsValidator : AbstractValidator<IReadOnlyList<RoomLimitRequest>>
{
    /// <summary>Requires every room to have a name, a positive limit and no second limit.</summary>
    public RoomLimitsValidator()
    {
        RuleForEach(rooms => rooms).NotNull().WithErrorCode(ErrorCodes.ValidationError).ChildRules(room =>
        {
            room.RuleFor(item => item.Room)
                .NotEmpty().WithErrorCode(ErrorCodes.ValidationError)
                .MaximumLength(Meter.RoomMaximumLength).WithErrorCode(ErrorCodes.ValidationError);
            room.RuleFor(item => item.Limit).GreaterThan(0).WithErrorCode(ErrorCodes.ValidationError);
        });
        RuleFor(rooms => rooms)
            .Must(rooms => rooms.DistinctBy(item => item?.Room?.Trim(), StringComparer.OrdinalIgnoreCase).Count() == rooms.Count)
            .WithErrorCode(ErrorCodes.ValidationError).WithMessage("Every room can only have one limit");
    }
}