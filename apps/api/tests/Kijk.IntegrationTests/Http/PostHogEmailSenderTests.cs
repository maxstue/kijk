using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Kijk.Infrastructure.Configuration;
using Kijk.Infrastructure.Notifications;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Kijk.IntegrationTests.Http;

public class PostHogEmailSenderTests
{
    [Test]
    public async Task BindsInboxEmailPreferenceFromConfiguration()
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Email:InvitationEmailsEnabled"] = "true"
        }).Build();
        using var provider = new ServiceCollection().AddNotifications(configuration).BuildServiceProvider();

        await Assert.That(provider.GetRequiredService<IOptions<EmailOptions>>().Value.InvitationEmailsEnabled).IsTrue();
    }

    [Test]
    public async Task WithoutProjectSecretNoEmailIsSent()
    {
        var transport = new Transport(HttpStatusCode.Accepted, true);
        using var client = new HttpClient(transport);
        var sender = Sender(client, null);
        await Assert.That(sender.Enabled).IsFalse();
        await sender.SendInboxInvitationAsync(Guid.NewGuid(), "user@example.test", CancellationToken.None);
        await Assert.That(transport.Key).IsNull();
    }

    [Test]
    public async Task SendsSensitiveEmailWithoutTrackingOrRemoteImagesWithStableKey()
    {
        var key = Guid.NewGuid();
        var transport = new Transport(HttpStatusCode.Accepted, true);
        using var client = new HttpClient(transport);
        await Sender(client).SendInboxInvitationAsync(key, "user@example.test", CancellationToken.None);
        await Assert.That(transport.Key).IsEqualTo(key.ToString("N"));
    }

    [Test]
    [Arguments(202, false)]
    [Arguments(409, true)]
    [Arguments(422, false)]
    [Arguments(429, true)]
    [Arguments(503, true)]
    public async Task FailuresAreSanitizedAndOnlyTransientOnesRetry(int status, bool retry)
    {
        using var client = new HttpClient(new Transport((HttpStatusCode)status, false));
        Exception? failure = null;
        try
        {
            await Sender(client).SendInboxInvitationAsync(Guid.NewGuid(), "user@example.test", CancellationToken.None);
        }
        catch (Exception error)
        {
            failure = error;
        }

        await Assert.That(failure).IsNotNull();
        await Assert.That(failure is HttpRequestException).IsEqualTo(retry);
        await Assert.That(failure!.ToString().Contains("user@example.test", StringComparison.Ordinal)).IsFalse();
    }

    private static PostHogEmailSender Sender(HttpClient client, string? secret = "test") => new(
        client,
        Options.Create(new EmailOptions { InvitationEmailsEnabled = true }),
        Options.Create(new PostHogOptions { SecretApiKey = secret }));

    private sealed class Transport(HttpStatusCode status, bool accepted) : HttpMessageHandler
    {
        public string? Key { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Key = request.Headers.GetValues("Idempotency-Key").Single();
            var payload = await request.Content!.ReadFromJsonAsync<JsonElement>(cancellationToken);
            await Assert.That(request.RequestUri!.AbsoluteUri).IsEqualTo("https://eu.posthog.com/api/messaging/send/email/");
            await Assert.That(request.Headers.Authorization!.ToString()).IsEqualTo("Bearer test");
            await Assert.That(payload.GetProperty("template_key").GetString()).IsEqualTo("kijk-space-invitation");
            await Assert.That(payload.GetProperty("tracking").GetBoolean()).IsFalse();
            await Assert.That(payload.GetProperty("sensitive").GetBoolean()).IsTrue();
            await Assert.That(payload.GetProperty("from").GetString()).IsEqualTo("kijk <invitations@kijk.justmax.xyz>");
            await Assert.That(payload.GetProperty("subject").GetString()).IsEqualTo("Your invitation to a shared space in Kijk");
            await Assert.That(payload.GetProperty("text").GetString()).Contains("https://kijk.justmax.xyz/inbox");
            var html = payload.GetProperty("html").GetString()!;
            await Assert.That(html).Contains("src=\"data:image/png;base64,").And.Contains("href=\"https://kijk.justmax.xyz/inbox\"");
            await Assert.That(html.Replace("https://kijk.justmax.xyz/inbox", "", StringComparison.Ordinal)).DoesNotContain("https://").And.DoesNotContain("http://");
            await Assert.That(payload.GetProperty("to").GetString()).IsEqualTo("user@example.test");
            await Assert.That(payload.EnumerateObject().Count()).IsEqualTo(8);
            return new HttpResponseMessage(status)
            {
                ReasonPhrase = "user@example.test",
                Content = JsonContent.Create(new
                {
                    message_id = accepted ? Guid.NewGuid() : Guid.Empty,
                    detail = "user@example.test"
                })
            };
        }
    }
}