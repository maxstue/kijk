import { LegalContact } from '@/shared/components/legal-contact';

export function PrivacyRights() {
  return (
    <section aria-labelledby='general-privacy' className='space-y-4'>
      <h2 className='text-xl font-semibold' id='general-privacy'>
        § 1 General information
      </h2>
      <h3 className='font-semibold'>Controller</h3>
      <LegalContact />
      <h3 className='font-semibold'>Legal bases, recipients and retention</h3>
      <p>
        We process account data and app content to provide Kijk under Article 6(1)(b) GDPR. Bank transactions that can
        reveal special categories of data are processed with your explicit consent under Article 9(2)(a). Article
        6(1)(a) applies to optional analytics and browser performance measurement. We rely on legitimate interests under
        Article 6(1)(f) to operate and protect the service, diagnose faults, handle feedback and deliver invitations on
        behalf of members.
      </p>
      <p>
        We keep your account and its content until you delete them. Shared data you added can remain available to other
        members after account deletion. Monthly database backups may contain data already deleted from the app. Section
        2 describes how long we keep those copies. Sections 2 and 3 explain the recipients, their transfer safeguards
        and the retention periods that apply to individual processes.
      </p>
      <h3 className='font-semibold'>Your rights</h3>
      <ul className='list-disc space-y-1 pl-6'>
        {[
          'Access (Art. 15)',
          'Rectification (Art. 16)',
          'Erasure (Art. 17)',
          'Restriction (Art. 18)',
          'Notification of recipients (Art. 19)',
          'Data portability (Art. 20)',
          'Withdraw consent for future processing (Art. 7(3))',
          'Complain to a supervisory authority (Art. 77)',
        ].map((right) => (
          <li key={right}>{right}</li>
        ))}
      </ul>
      <p>
        Use the contact details above to exercise your rights. Under Settings → Info, you can export all your data,
        change your consent or delete your account. Transactions and consumption can also be exported separately as CSV.
      </p>
      <p>
        The full export is a ZIP archive with CSV files and a machine-readable JSON file. It contains your account and
        settings, your spaces and everything you can see in them: shared data and your own private accounts,
        transactions, budgets and rules, and the import history. It leaves out private data of other members, uploaded
        bank files and the keyed hashes described in section 2, which have no meaning outside Kijk. We store the archive
        encrypted, only you can download it, and it expires after 7 days. An hourly cleanup then deletes it. Leaving a
        shared space deletes it immediately.
      </p>
      <section aria-labelledby='right-to-object' className='border-l-4 pl-4'>
        <h3 className='font-semibold' id='right-to-object'>
          Right to object under Article 21 GDPR
        </h3>
        <p>
          You can object at any time on grounds relating to your particular situation where we process data under
          Article 6(1)(f). We then stop processing it unless we demonstrate compelling legitimate grounds that override
          your interests, rights and freedoms or need it to establish, exercise or defend legal claims. Send your
          objection to the controller using the contact details above.
        </p>
      </section>
    </section>
  );
}
