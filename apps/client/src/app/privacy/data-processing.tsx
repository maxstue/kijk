interface Props {
  english: boolean;
}

export function PrivacyDataProcessing({ english }: Props) {
  return (
    <>
      <PrivacySignIn english={english} />
      <section className='space-y-3'>
        <h3 className='font-semibold'>{english ? 'Spaces and visibility' : 'Spaces und Sichtbarkeit'}</h3>
        <p>
          {english
            ? 'Everyone has an unshared personal space. Members of shared spaces see shared data, including its history, according to their role. Private accounts, their transactions and imports, and private budgets and categorization rules are visible only to their owner. Shared categorization rules apply throughout the space; members can see the counterparty name in those rules. Leaving or being removed deletes the member’s private data in that space and leaves shared data available to the remaining members.'
            : 'Jede Person hat einen persönlichen Space, der nicht geteilt wird. Mitglieder gemeinsamer Spaces sehen gemeinsame Daten samt Verlauf entsprechend ihrer Rolle. Private Konten mit ihren Umsätzen und Importen sowie private Budgets und Kategorieregeln sieht nur die Person, der sie gehören. Gemeinsame Kategorieregeln gelten im ganzen Space und zeigen den Mitgliedern den Namen der Gegenpartei. Wer austritt oder entfernt wird, verliert die privaten Daten in diesem Space. Gemeinsame Daten bleiben für die übrigen Mitglieder erhalten.'}
        </p>
      </section>
      <PrivacyInvitations english={english} />
      <section className='space-y-3'>
        <h3 className='font-semibold'>
          {english ? 'Consumption, finances and bank imports' : 'Verbrauch, Finanzen und Bankimport'}
        </h3>
        <p>
          {english
            ? 'We store the resources, meter readings, limits, categories, budgets, accounts and transactions you enter or import. Transactions include dates, amounts, currency, counterparties, cleaned payment descriptions, status and categories. For bank accounts we keep the account name and at most the last four IBAN characters. Transactions can reveal information about health, religion, politics or union membership. We ask for explicit consent before the first bank import, use the data for your budgets and statistics, and stop bank imports if you withdraw consent. Previously imported transactions remain until you delete them or your account.'
            : 'Wir speichern Ressourcen, Zählerstände, Limits, Kategorien, Budgets, Konten und Umsätze, die du eingibst oder importierst. Bei Umsätzen gehören dazu Datum, Betrag, Währung, Gegenpartei, bereinigter Verwendungszweck, Status und Kategorie. Bei Bankkonten speichern wir den Namen und höchstens die letzten vier Zeichen der IBAN. Umsätze können etwa Rückschlüsse auf Gesundheit, Religion, politische Ansichten oder eine Gewerkschaftsmitgliedschaft erlauben. Vor dem ersten Bankimport holen wir deshalb eine ausdrückliche Einwilligung ein. Wir nutzen die Umsätze für deine Budgets und Statistiken und stoppen Bankimporte nach dem Widerruf. Bereits importierte Umsätze bleiben bis zur Löschung der Umsätze oder deines Kontos erhalten.'}
        </p>
        <p>
          {english
            ? 'Bank CSV files are processed in the background and stored encrypted. We delete the file and review rows when the import completes or is cancelled. Hourly cleanup removes leftovers from closed imports and files that expire after 24 hours. We remove IBANs, card numbers, reference numbers and e-mail addresses from payment descriptions. Counterparty IBANs, creditor identifiers and mandate references are kept only as keyed hashes to match later imports and preserve corrections. You can shorten or remove payment descriptions and choose stricter settings that also replace private names and omit counterparty hashes.'
            : 'Bank-CSV-Dateien werden verschlüsselt gespeichert und im Hintergrund verarbeitet. Datei und Prüfzeilen werden nach Abschluss oder Abbruch des Imports gelöscht. Die stündliche Bereinigung entfernt Reste abgeschlossener Importe und Dateien, deren Frist von 24 Stunden abgelaufen ist. Aus Verwendungszwecken entfernen wir IBANs, Karten- und Referenznummern sowie E-Mail-Adressen. Gegenpartei-IBANs, Gläubigerkennungen und Mandatsreferenzen speichern wir nur als schlüsselgebundene Hashwerte, damit spätere Importe und Korrekturen zugeordnet werden können. Du kannst Verwendungszwecke kürzen oder weglassen und eine sparsamere Einstellung wählen, die zusätzlich Namen von Privatpersonen ersetzt und Gegenpartei-Hashes weglässt.'}
        </p>
      </section>
      <section className='space-y-3'>
        <h3 className='font-semibold'>{english ? 'AI in bank imports' : 'KI beim Bankimport'}</h3>
        <p>
          {english
            ? 'Server-side AI is disabled. Kijk currently sends no bank data to Mistral AI SAS (France). The former integration used masked column patterns for format recognition and selected, reduced booking text for category suggestions with consent.'
            : 'Die serverseitige KI ist abgeschaltet. Kijk sendet derzeit keine Bankdaten an Mistral AI SAS (Frankreich). Die frühere Integration nutzte maskierte Spaltenmuster zur Formaterkennung und mit Einwilligung ausgewählte, bereinigte Buchungstexte für Kategorievorschläge.'}{' '}
          <a className='underline' href='https://legal.mistral.ai/terms/privacy-policy/'>
            {english ? 'Mistral AI privacy policy' : 'Datenschutzerklärung von Mistral AI'}
          </a>
          .
        </p>
      </section>
    </>
  );
}

function PrivacySignIn({ english }: Props) {
  return (
    <section className='space-y-3'>
      <h3 className='font-semibold'>{english ? 'Account and sign-in' : 'Konto und Anmeldung'}</h3>
      <h4 className='font-semibold'>Clerk, Inc. ({english ? 'United States' : 'USA'})</h4>
      <p>
        {english
          ? 'Clerk processes your e-mail address and account and session identifiers to authenticate you (Art. 6(1)(b) GDPR). Your sign-in connection remains until you delete your Kijk account. Clerk’s data processing addendum provides standard contractual clauses for transfers where required.'
          : 'Clerk verarbeitet deine E-Mail-Adresse sowie Konto- und Sitzungskennungen, um dich anzumelden (Art. 6 Abs. 1 lit. b DSGVO). Die Anmeldeverknüpfung bleibt bis zur Löschung deines Kijk-Kontos bestehen. Clerks Auftragsverarbeitungsvertrag sieht Standardvertragsklauseln für erforderliche Drittlandübermittlungen vor.'}{' '}
        <a className='underline' href='https://clerk.com/legal/privacy'>
          {english ? 'Clerk privacy policy' : 'Datenschutzerklärung von Clerk'}
        </a>
        .
      </p>
      <h4 className='font-semibold'>Google Ireland Limited ({english ? 'Ireland' : 'Irland'})</h4>
      <p>
        {english
          ? 'If you choose Google sign-in, Google provides your account identifier, e-mail address, name and available profile picture to Clerk to connect your account (Art. 6(1)(b) GDPR). Kijk does not request access to other Google services. Google determines the retention of its own account data and describes the EU–U.S. Data Privacy Framework and standard contractual clauses for international transfers.'
          : 'Wenn du dich mit Google anmeldest, übermittelt Google deine Kontokennung, E-Mail-Adresse, Namen und gegebenenfalls dein Profilbild an Clerk, um dein Konto zu verbinden (Art. 6 Abs. 1 lit. b DSGVO). Kijk fordert keinen Zugriff auf andere Google-Dienste an. Google bestimmt die Speicherdauer der eigenen Kontodaten und nennt das EU–US Data Privacy Framework sowie Standardvertragsklauseln für internationale Übermittlungen.'}{' '}
        <a className='underline' href='https://policies.google.com/privacy'>
          {english ? 'Google privacy policy' : 'Datenschutzerklärung von Google'}
        </a>
        .
      </p>
      <h4 className='font-semibold'>
        GitHub B.V. ({english ? 'Netherlands' : 'Niederlande'}) / GitHub, Inc. ({english ? 'United States' : 'USA'})
      </h4>
      <p>
        {english
          ? 'If you choose GitHub sign-in, GitHub shares account identifiers and available profile and e-mail data with Clerk to connect your account (Art. 6(1)(b) GDPR). GitHub determines the retention of its own account data. Its privacy statement describes the EU–U.S. Data Privacy Framework and standard contractual clauses.'
          : 'Wenn du dich mit GitHub anmeldest, übermittelt GitHub Kontokennungen und verfügbare Profil- und E-Mail-Daten an Clerk, um dein Konto zu verbinden (Art. 6 Abs. 1 lit. b DSGVO). GitHub bestimmt die Speicherdauer der eigenen Kontodaten und beschreibt das EU–US Data Privacy Framework und Standardvertragsklauseln.'}{' '}
        <a
          className='underline'
          href='https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement'
        >
          {english ? 'GitHub privacy statement' : 'Datenschutzerklärung von GitHub'}
        </a>
        .
      </p>
    </section>
  );
}

function PrivacyInvitations({ english }: Props) {
  return (
    <section className='space-y-3' id='invitations'>
      <h3 className='font-semibold'>{english ? 'Invitations to shared spaces' : 'Einladungen in gemeinsame Spaces'}</h3>
      <p>
        {english
          ? 'The person inviting you supplies your unique Kijk name or e-mail address. We use it to deliver an invitation tied to you. Existing accounts receive it in the inbox. If you have no account, Clerk, Inc. and its e-mail delivery subprocessor SendGrid (Twilio Inc., United States) process the address to send a sign-up link. The basis is the inviting member’s legitimate interest in sharing the space with you (Art. 6(1)(f) GDPR); Clerk’s standard contractual clauses apply where required. There is no public invitation page.'
          : 'Die einladende Person gibt deinen eindeutigen Kijk-Namen oder deine E-Mail-Adresse an. Wir verwenden diese Angabe, um dir eine an dich gebundene Einladung zuzustellen. Bestehende Konten erhalten sie im Posteingang. Falls du noch kein Konto hast, verarbeiten Clerk, Inc. und der Versanddienstleister SendGrid (Twilio Inc., USA) die Adresse, um dir einen Registrierungslink zu schicken. Grundlage ist das berechtigte Interesse der einladenden Person, den Space mit dir zu teilen (Art. 6 Abs. 1 lit. f DSGVO). Für erforderliche Drittlandübermittlungen gelten Clerks Standardvertragsklauseln. Es gibt keine öffentliche Einladungsseite.'}{' '}
        <a className='underline' href='https://clerk.com/legal/subprocessors'>
          {english ? 'Clerk subprocessors' : 'Unterauftragsverarbeiter von Clerk'}
        </a>
        {' · '}
        <a className='underline' href='https://www.twilio.com/en-us/legal/privacy'>
          {english ? 'Twilio privacy policy' : 'Datenschutzerklärung von Twilio'}
        </a>
        .
      </p>
      <p>
        {english
          ? 'For an e-mail invitation, Kijk stores a masked display and a keyed fingerprint for matching, and can link it to an account identifier. Invitees’ unregistered addresses are not stored in Kijk’s invitation records. The response to the sender does not reveal whether you have an account. Invitations expire after seven days. The hourly cleanup requests deletion at Clerk once an invitation is linked to an account, accepted, declined, revoked or expired, and retries failed requests. Kijk removes closed invitation records after 30 days once provider cleanup has succeeded.'
          : 'Bei E-Mail-Einladungen speichert Kijk eine gekürzte Anzeige und einen mit einem Schlüssel erzeugten Prüfwert zum Abgleich. Eine Einladung kann einer Kontokennung zugeordnet werden. Vollständige E-Mail-Adressen stehen nicht in den Einladungsdatensätzen von Kijk. Die Rückmeldung an die einladende Person verrät nicht, ob du ein Konto hast. Einladungen verfallen nach sieben Tagen. Ein stündlicher Lauf veranlasst die Löschung bei Clerk, sobald die Einladung einem Konto zugeordnet, angenommen, abgelehnt, widerrufen oder abgelaufen ist. Fehlgeschlagene Löschungen werden wiederholt. Kijk löscht abgeschlossene Einladungsdatensätze nach 30 Tagen, sobald die Bereinigung beim Anbieter erfolgreich war.'}
      </p>
    </section>
  );
}
