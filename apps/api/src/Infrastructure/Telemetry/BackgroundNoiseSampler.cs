using System.Diagnostics;
using OpenTelemetry.Trace;

namespace Kijk.Infrastructure.Telemetry;

/// <summary>
/// Drops client spans without a parent and leaves every other decision to the inner sampler. Such a span is a database
/// query or HTTP call that no request and no message handler started, such as the Npgsql commands Wolverine's durability
/// agent sends several times per second. Queries inside a request or a handler have a parent, so those traces stay complete.
/// </summary>
internal sealed class BackgroundNoiseSampler(Sampler inner) : Sampler
{
    /// <inheritdoc />
    public override SamplingResult ShouldSample(in SamplingParameters samplingParameters) =>
        samplingParameters.Kind == ActivityKind.Client && samplingParameters.ParentContext.TraceId == default
            ? new SamplingResult(SamplingDecision.Drop)
            : inner.ShouldSample(samplingParameters);
}