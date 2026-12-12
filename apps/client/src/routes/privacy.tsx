import { createFileRoute } from '@tanstack/react-router';

import { PrivacyDataProcessing } from '@/app/privacy/data-processing';
import { PrivacyHosting } from '@/app/privacy/hosting';
import { PrivacyRights } from '@/app/privacy/rights';
import { PrivacyTelemetry } from '@/app/privacy/telemetry';

export const Route = createFileRoute('/privacy')({
  component: PrivacyPolicy,
});

function PrivacyPolicy() {
  return (
    <main className='mx-auto max-w-3xl space-y-8 px-4 py-12'>
      <header className='space-y-3'>
        <h1 className='text-3xl font-semibold'>Privacy Policy</h1>
        <p>
          Kijk stores what you enter and import so you can track consumption and finances. In shared spaces, members see
          shared data and only their own private data. People you invite by name or e-mail get an invitation in Kijk or
          a sign-up e-mail from Clerk. We use limited technical data to keep Kijk running. Optional analytics and
          browser performance tracing start only with your consent. You can export your data or delete your account in
          the app.
        </p>
      </header>

      <PrivacyRights />
      <PrivacyHosting />
      <section aria-labelledby='app-privacy' className='space-y-6'>
        <h2 className='text-xl font-semibold' id='app-privacy'>
          § 3 App
        </h2>
        <PrivacyDataProcessing />
        <PrivacyTelemetry />
      </section>
      <section className='space-y-3'>
        <h2 className='text-xl font-semibold'>Changes to this policy</h2>
        <p>We update this policy when Kijk or its data processing changes and publish the current version here.</p>
      </section>
    </main>
  );
}
