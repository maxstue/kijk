using System.Diagnostics;
using Kijk.Infrastructure.Telemetry;
using OpenTelemetry.Trace;

namespace Kijk.IntegrationTests.Telemetry;

public class BackgroundNoiseSamplerTests
{
    [Test]
    public async Task ADatabaseSpanWithoutParentIsDropped()
    {
        var decision = Decide(new AlwaysOnSampler(), default, ActivityKind.Client);

        await Assert.That(decision).IsEqualTo(SamplingDecision.Drop);
    }

    [Test]
    public async Task ADatabaseSpanInsideARequestIsKept()
    {
        var parent = new ActivityContext(ActivityTraceId.CreateRandom(), ActivitySpanId.CreateRandom(), ActivityTraceFlags.Recorded);

        var decision = Decide(new ParentBasedSampler(new AlwaysOnSampler()), parent, ActivityKind.Client);

        await Assert.That(decision).IsEqualTo(SamplingDecision.RecordAndSample);
    }

    [Test]
    public async Task OtherSpansFollowTheInnerSampler()
    {
        var kept = Decide(new AlwaysOnSampler(), default, ActivityKind.Server);
        var dropped = Decide(new AlwaysOffSampler(), default, ActivityKind.Server);

        await Assert.That(kept).IsEqualTo(SamplingDecision.RecordAndSample);
        await Assert.That(dropped).IsEqualTo(SamplingDecision.Drop);
    }

    private static SamplingDecision Decide(Sampler inner, ActivityContext parent, ActivityKind kind)
    {
        var traceId = parent.TraceId == default ? ActivityTraceId.CreateRandom() : parent.TraceId;
        return new BackgroundNoiseSampler(inner).ShouldSample(new SamplingParameters(parent, traceId, "span", kind)).Decision;
    }
}