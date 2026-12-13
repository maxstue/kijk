export function PrivacyTelemetry() {
  return (
    <>
      <section className='space-y-3'>
        <h3 className='font-semibold'>Technical error reporting</h3>
        <p>
          We collect limited technical data to diagnose faults and operate Kijk securely (Art. 6(1)(f) GDPR). Reports
          may contain the event time, version, operating environment, error type, code location and a short-lived
          request ID. Technical logs include route templates, status codes and fixed message templates without their
          values. We filter out error messages, account identifiers, submitted data, cookies and authorization headers.
          Server traces use a sample of requests and include technical data such as route templates, status codes and
          timings. Error reporting, technical logs and server tracing remain active even without optional analytics
          consent.
        </p>
        <p>
          Sentry (Functional Software, Inc., United States) receives error reports, logs and traces. Browser performance
          traces are sent only with consent under Art. 6(1)(a) GDPR. Retention for errors, logs and traces follows the
          Sentry plan and the settings for the respective data types. Sentry’s data processing addendum provides
          safeguards for transfers, including standard contractual clauses where required.{' '}
          <a className='underline' href='https://sentry.io/privacy/'>
            Sentry privacy policy
          </a>
          .
        </p>
      </section>
      <section className='space-y-3'>
        <h3 className='font-semibold'>PostHog Inc. (United States)</h3>
        <p>
          We use PostHog Cloud in the EU for the same technical error reports, logs and traces as Sentry, optional usage
          analytics, feedback and global feature switch definitions. PostHog’s agreement provides standard contractual
          clauses for transfers where required. Retention for error events, logs, analytics, traces and feedback follows
          the PostHog plan and the settings for the respective data types.{' '}
          <a className='underline' href='https://posthog.com/privacy'>
            PostHog privacy policy
          </a>
          .
        </p>
      </section>
      <section className='space-y-3'>
        <h3 className='font-semibold'>Optional analytics and browser performance tracing</h3>
        <p>
          With your consent (Art. 6(1)(a) GDPR), PostHog receives usage events associated with a random browser
          identifier. We do not connect it to your Kijk account. Sentry and PostHog receive sanitized route templates
          and timings from a sample of browser navigations. With consent, error reports also include browser and
          operating system versions, device type, screen dimensions and language. We omit account identifiers, actual
          route parameters and query values. We disable session recordings, heatmaps, surveys and automatic click, text
          and browser-error collection in analytics. You can withdraw consent at any time in Settings to stop future
          events and performance traces.
        </p>
      </section>
      <section className='space-y-3'>
        <h3 className='font-semibold'>Feedback and feature switches</h3>
        <p>
          When you send feedback, we forward your message and a random submission identifier to PostHog. We do not
          attach your account or link it to analytics. We use feedback to handle your request and improve Kijk (Art.
          6(1)(f) GDPR). Please leave out personal or financial details. The server downloads global feature switch
          definitions from PostHog without sending user data. The browser receives the decision from Kijk.
        </p>
      </section>
    </>
  );
}
