using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Kijk.Application.Notifications;
using Kijk.Infrastructure.Configuration;
using Microsoft.Extensions.Options;

namespace Kijk.Infrastructure.Notifications;

internal sealed class EmailOptions
{
    public bool InvitationEmailsEnabled { get; set; }
}

internal sealed class PostHogEmailSender(HttpClient client, IOptions<EmailOptions> options, IOptions<PostHogOptions> postHog) : IEmailSender
{
    private const string SendEndpoint = "https://eu.posthog.com/api/messaging/send/email/";

    private sealed record Submission([property: JsonPropertyName("message_id")] Guid MessageId);

    private readonly EmailOptions _settings = options.Value;

    public bool Enabled => _settings.InvitationEmailsEnabled && !string.IsNullOrWhiteSpace(postHog.Value.SecretApiKey);

    public async Task SendInboxInvitationAsync(Guid key, string recipient, CancellationToken cancellationToken)
    {
        if (!Enabled)
        {
            return;
        }

        using var request = new HttpRequestMessage(HttpMethod.Post, SendEndpoint)
        {
            Content = JsonContent.Create(new
            {
                template_key = "kijk-space-invitation",
                to = recipient,
                from = "kijk <invitations@kijk.justmax.xyz>",
                subject = InvitationEmail.Subject,
                html = InvitationEmail.Html,
                text = InvitationEmail.Text,
                sensitive = true,
                tracking = false
            })
        };
        request.Headers.Authorization = new("Bearer", postHog.Value.SecretApiKey);
        request.Headers.Add("Idempotency-Key", key.ToString("N"));

        HttpStatusCode status;
        try
        {
            using var response = await client.SendAsync(request, cancellationToken);
            if (response.StatusCode == HttpStatusCode.Accepted)
            {
                var submission = await response.Content.ReadFromJsonAsync<Submission>(cancellationToken);
                if (submission is null || submission.MessageId == Guid.Empty)
                {
                    throw new InvalidOperationException("Inbox email was not accepted.");
                }

                return;
            }

            status = response.StatusCode;
        }
        catch (Exception error) when (!cancellationToken.IsCancellationRequested &&
            error is HttpRequestException or OperationCanceledException or JsonException or NotSupportedException)
        {
            throw new HttpRequestException("Inbox email transport failed.");
        }

        // Wolverine retries transient HTTP failures. Never include a response body or reason phrase.
        if (status is HttpStatusCode.Conflict or HttpStatusCode.RequestTimeout or HttpStatusCode.TooManyRequests || (int)status >= 500)
        {
            throw new HttpRequestException($"Inbox email unavailable ({(int)status}).", null, status);
        }

        throw new InvalidOperationException($"Inbox email rejected ({(int)status}).");
    }
}