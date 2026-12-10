using System.Diagnostics;
using OpenTelemetry.Trace;

namespace Kijk.Infrastructure.Telemetry;

/// <summary>
/// Drops root spans that only come from background polling and leaves every other decision to the inner sampler.
/// Wolverine polls its PostgreSQL tables several times per second; without this, each poll becomes its own trace.
/// </summary>
/// <remarks>
/// A client span without a parent is a database query or HTTP call that no request and no message handler started, such
/// as Npgsql commands of the Wolverine durability agent. Queries inside a request or a handler have a parent and follow
/// the inner sampler, so those traces stay complete.
/// </remarks>
internal sealed class BackgroundNoiseSampler(Sampler inner) : Sampler
{
    /// <summary>The span Wolverine starts for its node assignment health check.</summary>
    internal const string NodeAssignmentsSpan = "wolverine_node_assignments";

    private static readonly SamplingResult Drop = new(SamplingDecision.Drop);

    /// <inheritdoc />
    public override SamplingResult ShouldSample(in SamplingParameters samplingParameters)
    {
        var isRoot = samplingParameters.ParentContext.TraceId == default;
        if (isRoot && (samplingParameters.Kind == ActivityKind.Client || samplingParameters.Name == NodeAssignmentsSpan))
        {
            return Drop;
        }

        return inner.ShouldSample(samplingParameters);
    }
}