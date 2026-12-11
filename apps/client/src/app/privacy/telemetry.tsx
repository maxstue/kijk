interface Props {
  english: boolean;
}

export function PrivacyTelemetry({ english }: Props) {
  return (
    <>
      <section className='space-y-3'>
        <h3 className='font-semibold'>{english ? 'Technical error reporting' : 'Technische Fehlerberichte'}</h3>
        <p>
          {english
            ? 'We collect limited technical data to diagnose faults and operate Kijk securely (Art. 6(1)(f) GDPR). Reports may contain the event time, version, operating environment, error type, code location and a short-lived request ID. We filter out error messages, account identifiers, submitted data, cookies and authorization headers. Server traces use a sample of requests and include technical data such as route templates, status codes and timings. Error reporting and server tracing remain active even without optional analytics consent.'
            : 'Für Fehlerdiagnose und sicheren Betrieb erfassen wir begrenzte technische Daten (Art. 6 Abs. 1 lit. f DSGVO). Fehlerberichte können Zeitpunkt, Version, Betriebsumgebung, Fehlertyp, Codeposition und eine kurzlebige Anfragekennung enthalten. Wir entfernen Fehlermeldungen, Kontokennungen, Eingaben, Cookies und Autorisierungsheader. Server-Traces beruhen auf einer Stichprobe und erfassen technische Angaben wie Routenvorlagen, Statuscodes und Laufzeiten. Fehlerberichte und Server-Traces sind auch ohne Einwilligung in die optionale Analyse aktiv.'}
        </p>
        <p>
          {english
            ? 'Sentry (Functional Software, Inc., United States) receives error reports and traces. Browser performance traces are sent only with consent under Art. 6(1)(a) GDPR. Retention for errors and traces follows the Sentry plan and the settings for the respective data types. Sentry’s data processing addendum provides safeguards for transfers, including standard contractual clauses where required.'
            : 'Sentry (Functional Software, Inc., USA) erhält Fehlerberichte und Traces. Performance-Traces aus dem Browser werden nur mit deiner Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO gesendet. Die Speicherdauer von Fehlerereignissen und Traces richtet sich nach dem Sentry-Tarif und den Einstellungen für den jeweiligen Datentyp. Sentry sieht in seinem Auftragsverarbeitungsvertrag Garantien für Drittlandübermittlungen vor, bei Bedarf auch Standardvertragsklauseln.'}{' '}
          <a className='underline' href='https://sentry.io/privacy/'>
            {english ? 'Sentry privacy policy' : 'Datenschutzerklärung von Sentry'}
          </a>
          .
        </p>
      </section>
      <section className='space-y-3'>
        <h3 className='font-semibold'>PostHog Inc. ({english ? 'United States' : 'USA'})</h3>
        <p>
          {english
            ? 'We use PostHog Cloud in the EU for the same technical error reports and traces as Sentry, optional usage analytics, feedback and global feature switch definitions. PostHog’s agreement provides standard contractual clauses for transfers where required. Retention for error events, analytics, traces and feedback follows the PostHog plan and the settings for the respective data types.'
            : 'Wir nutzen PostHog Cloud in der EU für dieselben Fehlerberichte und Traces wie bei Sentry sowie für optionale Nutzungsanalyse, Feedback und die Definition globaler Funktionsschalter. PostHogs Vertrag sieht Standardvertragsklauseln für erforderliche Drittlandübermittlungen vor. Die Speicherdauer von Fehlerereignissen, Analyse, Traces und Feedback richtet sich nach dem PostHog-Tarif und den Einstellungen für den jeweiligen Datentyp.'}{' '}
          <a className='underline' href='https://posthog.com/privacy'>
            {english ? 'PostHog privacy policy' : 'Datenschutzerklärung von PostHog'}
          </a>
          .
        </p>
      </section>
      <section className='space-y-3'>
        <h3 className='font-semibold'>
          {english
            ? 'Optional analytics and browser performance tracing'
            : 'Optionale Nutzungsanalyse und Performance-Messung im Browser'}
        </h3>
        <p>
          {english
            ? 'With your consent (Art. 6(1)(a) GDPR), PostHog receives usage events associated with a random browser identifier. We do not connect it to your Kijk account. Sentry and PostHog receive sanitized route templates and timings from a sample of browser navigations. We omit account identifiers, actual route parameters and query values. We disable session recordings, heatmaps, surveys and automatic click, text and browser-error collection in analytics. You can withdraw consent at any time in Settings to stop future events and performance traces.'
            : 'Mit deiner Einwilligung (Art. 6 Abs. 1 lit. a DSGVO) erhält PostHog Nutzungsereignisse mit einer zufälligen Browserkennung. Diese verknüpfen wir nicht mit deinem Kijk-Konto. Sentry und PostHog erhalten bereinigte Routenvorlagen und Laufzeiten aus einer Stichprobe von Navigationen im Browser. Kontokennungen, konkrete Routenparameter und Query-Werte lassen wir weg. Sitzungsaufzeichnungen, Heatmaps, Umfragen und die automatische Erfassung von Klicks, Texten und Browserfehlern in der Analyse sind abgeschaltet. Du kannst in den Einstellungen jederzeit widerrufen, damit keine weiteren Ereignisse und Performance-Traces gesendet werden.'}
        </p>
      </section>
      <section className='space-y-3'>
        <h3 className='font-semibold'>
          {english ? 'Feedback and feature switches' : 'Feedback und Funktionsschalter'}
        </h3>
        <p>
          {english
            ? 'When you send feedback, we forward your message and a random submission identifier to PostHog. We do not attach your account or link it to analytics. We use feedback to handle your request and improve Kijk (Art. 6(1)(f) GDPR). Please leave out personal or financial details. The server downloads global feature switch definitions from PostHog without sending user data. The browser receives the decision from Kijk.'
            : 'Wenn du Feedback absendest, leiten wir deine Nachricht mit einer zufälligen Kennung an PostHog weiter. Konto und Analysekennung werden damit nicht verknüpft. Wir verarbeiten Feedback, um dein Anliegen zu bearbeiten und Kijk zu verbessern (Art. 6 Abs. 1 lit. f DSGVO). Bitte füge keine persönlichen oder finanziellen Angaben hinzu. Der Server lädt die Definitionen globaler Funktionsschalter von PostHog ohne Nutzerdaten. Der Browser erhält die Entscheidung von Kijk.'}
        </p>
      </section>
    </>
  );
}
