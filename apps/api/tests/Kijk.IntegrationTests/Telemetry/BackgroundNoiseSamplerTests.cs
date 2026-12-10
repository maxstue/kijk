using System.Diagnostics;
using Kijk.Infrastructure.Telemetry;
using OpenTelemetry.Trace;

namespace Kijk.IntegrationTests.Telemetry;

public class BackgroundNoiseSamplerTests
{
    private static readonly Sampler Sampler = new BackgroundNoiseSampler(new ParentBasedSampler(new AlwaysOnSampler()));

    private static readonly ActivityContext RequestParent =
        new(ActivityTraceId.CreateRandom(), ActivitySpanId.CreateRandom(), ActivityTraceFlags.Recorded);

    [Test]
    public async Task ARootDatabaseSpanFromPollingIsDropped()
    {
        var decision = Decide(default, "kijk", ActivityKind.Client);

        await Assert.That(decision).IsEqualTo(SamplingDecision.Drop);
    }

    [Test]
    public async Task TheNodeAssignmentHealthCheckIsDropped()
    {
        var decision = Decide(default, BackgroundNoiseSampler.NodeAssignmentsSpan, ActivityKind.Internal);

        await Assert.That(decision).IsEqualTo(SamplingDecision.Drop);
    }

    [Test]
    public async Task ADatabaseSpanInsideARequestIsKept()
    {
        var decision = Decide(RequestParent, "kijk", ActivityKind.Client);

        await Assert.That(decision).IsEqualTo(SamplingDecision.RecordAndSample);
    }

    [Test]
    public async Task ARequestIsKept()
    {
        var decision = Decide(default, "GET /api/users/me", ActivityKind.Server);

        await Assert.That(decision).IsEqualTo(SamplingDecision.RecordAndSample);
    }

    [Test]
    public async Task AMessageHandlerIsKept()
    {
        var decision = Decide(default, "Kijk.Application.Spaces.CleanupInvitations", ActivityKind.Internal);

        await Assert.That(decision).IsEqualTo(SamplingDecision.RecordAndSample);
    }

    [Test]
    public async Task TheInnerSamplerStillDecidesForOtherSpans()
    {
        var sampler = new BackgroundNoiseSampler(new AlwaysOffSampler());

        var decision = sampler.ShouldSample(new SamplingParameters(default, ActivityTraceId.CreateRandom(), "GET /api/users/me", ActivityKind.Server)).Decision;

        await Assert.That(decision).IsEqualTo(SamplingDecision.Drop);
    }

    private static SamplingDecision Decide(ActivityContext parent, string name, ActivityKind kind) =>
        Sampler.ShouldSample(new SamplingParameters(parent, parent.TraceId == default ? ActivityTraceId.CreateRandom() : parent.TraceId, name, kind)).Decision;
}