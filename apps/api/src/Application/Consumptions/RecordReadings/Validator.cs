using Kijk.Application.Consumptions.Shared;
using Kijk.Shared;

namespace Kijk.Application.Consumptions.RecordReadings;

/// <summary>Validates the readings of several meters.</summary>
public sealed class RecordReadingsRequestValidator : AbstractValidator<RecordReadingsRequest>
{
    /// <summary>The maximum number of readings in one request.</summary>
    public const int MaximumReadings = 100;

    /// <summary>Creates the rules for recording readings.</summary>
    /// <param name="timeProvider">The clock used to validate the date.</param>
    public RecordReadingsRequestValidator(TimeProvider timeProvider)
    {
        RuleFor(request => request.Date)
            .NotEmpty().WithErrorCode(ErrorCodes.ValidationError).WithMessage("'Date' must be set")
            .Must(date => date.Date <= timeProvider.GetUtcNow().UtcDateTime.Date)
            .WithErrorCode(ErrorCodes.ValidationError).WithMessage("'Date' must not be in the future");

        RuleFor(request => request.Readings)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithErrorCode(ErrorCodes.ValidationError).WithMessage("At least one reading is required")
            .Must(readings => readings.Count <= MaximumReadings)
            .WithErrorCode(ErrorCodes.ValidationError).WithMessage($"At most {MaximumReadings} readings are allowed")
            .Must(readings => readings.DistinctBy(reading => (reading.ResourceId, reading.MeterId)).Count() == readings.Count)
            .WithErrorCode(ErrorCodes.ValidationError).WithMessage("Every meter can only have one reading");

        RuleForEach(request => request.Readings).ChildRules(reading =>
        {
            reading.RuleFor(item => item.ResourceId).NotEmpty().WithErrorCode(ErrorCodes.ValidationError);
            reading.RuleFor(item => item.Value).GreaterThanOrEqualTo(0).WithErrorCode(ErrorCodes.ValidationError);
            reading.RuleFor(item => item.ValueType).IsInEnum().WithErrorCode(ErrorCodes.ValidationError);
            reading.RuleFor(item => item.Description).MaximumLength(ConsumptionValidationRules.DescriptionMaximumLength)
                .WithErrorCode(ErrorCodes.ValidationError);
            reading.RuleFor(item => item.Replacement).Null()
                .When(item => item.ValueType != MeterReadingValueTypes.Absolute)
                .WithErrorCode(ErrorCodes.ValidationError).WithMessage("Only a meter reading can belong to a replaced meter");
            reading.RuleFor(item => item.Replacement!.FinalReading).GreaterThanOrEqualTo(0)
                .When(item => item.Replacement is not null).WithErrorCode(ErrorCodes.ValidationError);
            reading.RuleFor(item => item.Replacement!.InitialReading).GreaterThanOrEqualTo(0)
                .When(item => item.Replacement is not null).WithErrorCode(ErrorCodes.ValidationError);
        });
    }
}