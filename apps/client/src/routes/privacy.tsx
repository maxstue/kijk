import { createFileRoute, Link } from '@tanstack/react-router';

import { PrivacyDataProcessing } from '@/app/privacy/data-processing';
import { PrivacyHosting } from '@/app/privacy/hosting';
import { PrivacyRights } from '@/app/privacy/rights';
import { PrivacyTelemetry } from '@/app/privacy/telemetry';

export const Route = createFileRoute('/privacy')({
  validateSearch: (search: Record<string, unknown>): { lang?: 'de' } => (search.lang === 'de' ? { lang: 'de' } : {}),
  component: PrivacyPolicy,
});

function PrivacyPolicy() {
  const { lang } = Route.useSearch();
  const english = lang !== 'de';

  return (
    <main className='mx-auto max-w-3xl space-y-8 px-4 py-12' lang={english ? 'en' : 'de'}>
      <header className='space-y-3'>
        <Link
          className='underline'
          hrefLang={english ? 'de' : 'en'}
          lang={english ? 'de' : 'en'}
          search={english ? { lang: 'de' } : {}}
          to='/privacy'
        >
          {english ? 'Deutsch' : 'English'}
        </Link>
        <h1 className='text-3xl font-semibold'>{english ? 'Privacy Policy' : 'Datenschutzerklärung'}</h1>
        {!english && <p>Die englische Fassung ist maßgeblich.</p>}
        <p>
          {english
            ? 'Kijk stores what you enter and import so you can track consumption and finances. In shared spaces, members see shared data and only their own private data. People you invite by name or e-mail get an invitation in Kijk or a sign-up e-mail from Clerk. We use limited technical data to keep Kijk running. Optional analytics and browser performance tracing start only with your consent. You can export your data or delete your account in the app.'
            : 'Kijk speichert deine Eingaben und Importe, damit du deinen Verbrauch und deine Finanzen verfolgen kannst. In gemeinsamen Spaces sehen Mitglieder gemeinsame Daten und nur ihre eigenen privaten Daten. Wer per Name oder E-Mail eingeladen wird, erhält eine Einladung in Kijk oder eine Registrierungs-E-Mail von Clerk. Für den Betrieb nutzen wir begrenzte technische Daten. Optionale Nutzungsanalyse und Performance-Messung im Browser starten erst mit deiner Einwilligung. Du kannst in der App Daten exportieren oder dein Konto löschen.'}
        </p>
      </header>

      <PrivacyRights english={english} />
      <PrivacyHosting english={english} />
      <section aria-labelledby='app-privacy' className='space-y-6'>
        <h2 className='text-xl font-semibold' id='app-privacy'>
          § 3 App
        </h2>
        <PrivacyDataProcessing english={english} />
        <PrivacyTelemetry english={english} />
      </section>
      <section className='space-y-3'>
        <h2 className='text-xl font-semibold'>{english ? 'Changes to this policy' : 'Änderungen dieser Erklärung'}</h2>
        <p>
          {english
            ? 'We update this policy when Kijk or its data processing changes and publish the current version here.'
            : 'Wenn sich Kijk oder die Verarbeitung deiner Daten ändert, aktualisieren wir diese Erklärung. Die aktuelle Fassung findest du auf dieser Seite.'}
        </p>
      </section>
    </main>
  );
}
