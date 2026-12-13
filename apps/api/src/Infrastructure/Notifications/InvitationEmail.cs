namespace Kijk.Infrastructure.Notifications;

/// <summary>Generic inbox notice. Keep all resources inline so opening the message requires no remote requests.</summary>
internal static class InvitationEmail
{
    private const string Inbox = "https://kijk.justmax.xyz/inbox";
    private const string Intro = "You’ve been invited to join a shared space in Kijk.";
    private const string Expiry = "Invitations expire 7 days after they’re sent.";
    private const string Preferences = "You can turn off invitation emails in your privacy settings.";

    internal const string Subject = "Your invitation to a shared space in Kijk";

    internal const string Text = $"""
        Kijk

        Your invitation

        {Intro}

        {Expiry}

        Review invitation: {Inbox}

        © Kijk
        {Preferences}
        """;

    internal static readonly string Html = $"""
        <!doctype html>
        <html lang="en">
        <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
        <body style="margin:0;background:#fff;color:#17171a;font:16px/1.5 Arial,sans-serif">
          <div style="max-width:512px;margin:auto;padding:28px 24px">
            <img src="data:image/png;base64,{Logo()}" width="123" height="123" alt="Kijk" style="border-radius:24px">
            <h1 style="margin:36px 0 16px;font-size:28px;color:#111827">Your invitation</h1>
            <p>{Intro}</p>
            <p>{Expiry}</p>
            <p style="margin:32px 0 16px">
              <a href="{Inbox}" style="display:inline-block;background:#17171a;color:#fff;padding:10px 16px;border-radius:7px;text-decoration:none">Review invitation</a>
            </p>
            <p>If the button doesn’t work, <a href="{Inbox}" style="color:#17171a">click here</a>.</p>
            <div style="margin-top:60px;border-top:1px dashed #b6bac5;padding-top:16px;font-size:14px;color:#626779">
              © Kijk<br>{Preferences}
            </div>
          </div>
        </body>
        </html>
        """;

    private static string Logo()
    {
        using var stream = typeof(InvitationEmail).Assembly.GetManifestResourceStream(typeof(InvitationEmail), "Kijk.png")
            ?? throw new InvalidOperationException("Missing invitation logo.");
        var bytes = new byte[stream.Length];
        stream.ReadExactly(bytes);
        return Convert.ToBase64String(bytes);
    }
}