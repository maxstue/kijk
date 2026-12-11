interface Props {
  english: boolean;
}

export function PrivacyHosting({ english }: Props) {
  return (
    <section aria-labelledby='hosting-privacy' className='space-y-4'>
      <h2 className='text-xl font-semibold' id='hosting-privacy'>
        {english ? '§ 2 Website and hosting' : '§ 2 Website und Hosting'}
      </h2>
      <h3 className='font-semibold'>Cloudflare, Inc. ({english ? 'United States' : 'USA'})</h3>
      <p>
        {english
          ? 'Cloudflare routes requests to kijk.justmax.xyz and protects it against attacks. To do so it processes IP addresses and request metadata. We rely on our legitimate interest in a secure and available website (Art. 6(1)(f) GDPR). Cloudflare retains technical data under its service and security policies and uses the EU–U.S. Data Privacy Framework where it applies to transfers.'
          : 'Cloudflare leitet Anfragen an kijk.justmax.xyz weiter und schützt die Website vor Angriffen. Dazu verarbeitet Cloudflare IP-Adressen und Metadaten der Anfragen. Grundlage ist unser berechtigtes Interesse an einem sicheren und verfügbaren Angebot (Art. 6 Abs. 1 lit. f DSGVO). Cloudflare speichert technische Daten nach seinen Betriebs- und Sicherheitsvorgaben. Für erfasste Übermittlungen gilt das EU–US Data Privacy Framework.'}{' '}
        <a className='underline' href='https://www.cloudflare.com/privacypolicy/'>
          {english ? 'Cloudflare privacy policy' : 'Datenschutzerklärung von Cloudflare'}
        </a>
        .
      </p>
      <h3 className='font-semibold'>Railway Corporation ({english ? 'United States' : 'USA'})</h3>
      <p>
        {english
          ? 'Railway hosts the app, database and encrypted backups in the EU. Platform HTTP logs and application logs can contain technical request and error metadata such as IP addresses, timestamps and status codes. Hosting is necessary to provide Kijk (Art. 6(1)(b) GDPR); operational logging serves security and fault diagnosis (Art. 6(1)(f)). We keep monthly backups for recovery. The twice-yearly cleanup identifies backups older than 183 days for review. Automatic deletion is disabled, so older backups may remain until they are removed manually. Railway retains platform logs according to its hosting settings and uses standard contractual clauses for transfers where required.'
          : 'Railway hostet App, Datenbank und verschlüsselte Sicherungen in der EU. HTTP-Logs der Plattform und Server-Logs können technische Anfrage- und Fehlerdaten wie IP-Adresse, Zeitpunkt und Statuscode enthalten. Das Hosting dient der Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO). Betriebsprotokolle dienen Sicherheit und Fehlerdiagnose (Art. 6 Abs. 1 lit. f). Wir speichern monatliche Sicherungen zur Wiederherstellung. Der halbjährliche Bereinigungslauf ermittelt Sicherungen, die älter als 183 Tage sind. Die automatische Löschung ist deaktiviert. Ältere Sicherungen können bis zur manuellen Löschung erhalten bleiben. Plattform-Logs unterliegen den Aufbewahrungseinstellungen des Hostings. Für erforderliche Drittlandübermittlungen sieht Railway Standardvertragsklauseln vor.'}{' '}
        <a className='underline' href='https://railway.com/legal/privacy'>
          {english ? 'Railway privacy policy' : 'Datenschutzerklärung von Railway'}
        </a>
        .
      </p>
      <BrowserStorageTable english={english} />
    </section>
  );
}

function BrowserStorageTable({ english }: Props) {
  const storage = [
    [
      '__session, __client, __client_uat (Clerk)',
      english ? 'Depends on session and Clerk settings' : 'Abhängig von Sitzung und Clerk-Einstellungen',
      english
        ? 'Sign-in and session status (§ 25(2) no. 2 TDDDG)'
        : 'Anmeldung und Sitzungsstatus (§ 25 Abs. 2 Nr. 2 TDDDG)',
    ],
    [
      'kijk-cookie_consent',
      english ? 'Until cleared or changed' : 'Bis zur Löschung oder Änderung',
      english
        ? 'Stores your analytics choice (§ 25(2) no. 2 TDDDG)'
        : 'Speichert deine Auswahl zur Analyse (§ 25 Abs. 2 Nr. 2 TDDDG)',
    ],
    [
      'ph_*_posthog',
      english
        ? 'Cookie up to one year; local storage until removed'
        : 'Cookie bis zu einem Jahr; lokaler Speicher bis zur Entfernung',
      english
        ? 'Analytics identifier after consent (§ 25(1) TDDDG)'
        : 'Analysekennung nach Einwilligung (§ 25 Abs. 1 TDDDG)',
    ],
    [
      'kijk-theme, kijk-last-space:*, kijk-hidden-rule-suggestions',
      english ? 'Until removed by the app or in the browser' : 'Bis zur Entfernung durch die App oder im Browser',
      english
        ? 'Remembers the display mode, last space and hidden suggestions you chose (§ 25(2) no. 2 TDDDG)'
        : 'Merkt Darstellungsmodus, letzten Space und ausgeblendete Vorschläge für deine gewählten Funktionen (§ 25 Abs. 2 Nr. 2 TDDDG)',
    ],
  ];

  return (
    <>
      <h3 className='font-semibold'>{english ? 'Cookies and browser storage' : 'Cookies und Browserspeicher'}</h3>
      <div className='overflow-x-auto'>
        <table className='w-full text-left text-sm [&_td]:p-2 [&_th]:p-2 [&_tr]:border-b'>
          <thead>
            <tr>
              <th scope='col'>Name</th>
              <th scope='col'>{english ? 'Duration' : 'Speicherdauer'}</th>
              <th scope='col'>{english ? 'Purpose and legal basis' : 'Zweck und Rechtsgrundlage'}</th>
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
