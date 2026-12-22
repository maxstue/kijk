export function PrivacyHosting() {
  return (
    <section aria-labelledby='hosting-privacy' className='space-y-4'>
      <h2 className='text-xl font-semibold' id='hosting-privacy'>
        § 2 Website and hosting
      </h2>
      <h3 className='font-semibold'>Cloudflare, Inc. (United States)</h3>
      <p>
        Cloudflare routes requests to kijk.justmax.xyz and protects it against attacks. To do so it processes IP
        addresses and request metadata. We rely on our legitimate interest in a secure and available website (Art.
        6(1)(f) GDPR). Cloudflare retains technical data under its service and security policies and uses the EU–U.S.
        Data Privacy Framework where it applies to transfers.{' '}
        <a className='underline' href='https://www.cloudflare.com/privacypolicy/'>
          Cloudflare privacy policy
        </a>
        .
      </p>
      <h3 className='font-semibold'>Railway Corporation (United States)</h3>
      <p>
        Railway hosts the app, database and encrypted backups in the EU. Platform HTTP logs and application logs can
        contain technical request and error metadata such as IP addresses, timestamps and status codes. Hosting is
        necessary to provide Kijk (Art. 6(1)(b) GDPR); operational logging serves security and fault diagnosis (Art.
        6(1)(f)). We keep monthly backups for recovery. The twice-yearly cleanup identifies backups older than 183 days
        for review. Automatic deletion is disabled, so older backups may remain until they are removed manually. Railway
        retains platform logs according to its hosting settings and uses standard contractual clauses for transfers
        where required.{' '}
        <a className='underline' href='https://railway.com/legal/privacy'>
          Railway privacy policy
        </a>
        .
      </p>
      <BrowserStorageTable />
    </section>
  );
}

function BrowserStorageTable() {
  const storage = [
    [
      '__session, __client, __client_uat (Clerk)',
      'Depends on session and Clerk settings',
      'Sign-in and session status (§ 25(2) no. 2 TDDDG)',
    ],
    ['kijk-cookie_consent', 'Until cleared or changed', 'Stores your analytics choice (§ 25(2) no. 2 TDDDG)'],
    [
      'ph_*_posthog',
      'Cookie up to one year; local storage until removed',
      'Analytics identifier after consent (§ 25(1) TDDDG)',
    ],
    [
      'kijk-theme, kijk-last-space:*, kijk-hidden-rule-suggestions',
      'Until removed by the app or in the browser',
      'Remembers the display mode and theme, last space and hidden suggestions you chose (§ 25(2) no. 2 TDDDG)',
    ],
  ];

  return (
    <>
      <h3 className='font-semibold'>Cookies and browser storage</h3>
      <div className='overflow-x-auto'>
        <table className='w-full text-left text-sm [&_td]:p-2 [&_th]:p-2 [&_tr]:border-b'>
          <thead>
            <tr>
              <th scope='col'>Name</th>
              <th scope='col'>Duration</th>
              <th scope='col'>Purpose and legal basis</th>
            </tr>
          </thead>
          <tbody>
            {storage.map(([name, duration, purpose]) => (
              <tr key={name}>
                <th scope='row'>{name}</th>
                <td>{duration}</td>
                <td>{purpose}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
