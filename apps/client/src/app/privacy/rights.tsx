import { LegalContact } from '@/shared/components/legal-contact';

interface Props {
  english: boolean;
}

export function PrivacyRights({ english }: Props) {
  return (
    <section aria-labelledby='general-privacy' className='space-y-4'>
      <h2 className='text-xl font-semibold' id='general-privacy'>
        {english ? '§ 1 General information' : '§ 1 Allgemeines'}
      </h2>
      <h3 className='font-semibold'>{english ? 'Controller' : 'Verantwortlicher'}</h3>
      <LegalContact />
      <h3 className='font-semibold'>
        {english ? 'Legal bases, recipients and retention' : 'Rechtsgrundlagen, Empfänger und Speicherdauer'}
      </h3>
      <p>
        {english
          ? 'We process account data and app content to provide Kijk under Article 6(1)(b) GDPR. Bank transactions that can reveal special categories of data are processed with your explicit consent under Article 9(2)(a). Article 6(1)(a) applies to optional analytics and browser performance measurement. We rely on legitimate interests under Article 6(1)(f) to operate and protect the service, diagnose faults, handle feedback and deliver invitations on behalf of members.'
          : 'Wir verarbeiten Kontodaten und App-Inhalte zur Bereitstellung von Kijk nach Art. 6 Abs. 1 lit. b DSGVO. Bankumsätze, aus denen besondere Kategorien personenbezogener Daten hervorgehen können, verarbeiten wir mit deiner ausdrücklichen Einwilligung nach Art. 9 Abs. 2 lit. a. Für optionale Nutzungsanalyse und Performance-Messung im Browser gilt Art. 6 Abs. 1 lit. a. Auf Art. 6 Abs. 1 lit. f stützen wir den sicheren Betrieb, die Fehlerdiagnose, die Bearbeitung von Feedback und den Versand von Einladungen im Interesse der einladenden Mitglieder.'}
      </p>
      <p>
        {english
          ? 'We keep your account and its content until you delete them. Shared data you added can remain available to other members after account deletion. Our monthly encrypted database backups in the EU expire after at most 12 months and may contain data already deleted from the app. Sections 2 and 3 explain the recipients, their transfer safeguards and the retention periods that apply to individual processes.'
          : 'Konto und Inhalte speichern wir bis zur Löschung. Gemeinsame Daten, die du beigetragen hast, können nach deiner Kontolöschung für andere Mitglieder erhalten bleiben. Unsere monatlichen verschlüsselten Datenbanksicherungen in der EU werden spätestens nach zwölf Monaten gelöscht und können noch Daten enthalten, die du bereits in der App gelöscht hast. Die Abschnitte 2 und 3 nennen Empfänger, Garantien für Drittlandübermittlungen und besondere Aufbewahrungsfristen.'}
      </p>
      <h3 className='font-semibold'>{english ? 'Your rights' : 'Deine Rechte'}</h3>
      <ul className='list-disc space-y-1 pl-6'>
        {(english
          ? [
              'Access (Art. 15)',
              'Rectification (Art. 16)',
              'Erasure (Art. 17)',
              'Restriction (Art. 18)',
              'Notification of recipients (Art. 19)',
              'Data portability (Art. 20)',
              'Withdraw consent for future processing (Art. 7(3))',
              'Complain to a supervisory authority (Art. 77)',
            ]
          : [
              'Auskunft (Art. 15)',
              'Berichtigung (Art. 16)',
              'Löschung (Art. 17)',
              'Einschränkung der Verarbeitung (Art. 18)',
              'Mitteilung an Empfänger (Art. 19)',
              'Datenübertragbarkeit (Art. 20)',
              'Widerruf einer Einwilligung mit Wirkung für die Zukunft (Art. 7 Abs. 3)',
              'Beschwerde bei einer Aufsichtsbehörde (Art. 77)',
            ]
        ).map((right) => (
          <li key={right}>{right}</li>
        ))}
      </ul>
      <p>
        {english
          ? 'Use the contact details above to exercise your rights. In the app, you can export transactions and consumption as CSV, change your consent or delete your account under Settings → Info.'
          : 'Du kannst deine Rechte über die oben genannte Kontaktadresse geltend machen. In der App kannst du Umsätze und Verbrauchsdaten als CSV exportieren. Unter Settings → Info kannst du Einwilligungen ändern und dein Konto löschen.'}
      </p>
      <section aria-labelledby='right-to-object' className='border-l-4 pl-4'>
        <h3 className='font-semibold' id='right-to-object'>
          {english ? 'Right to object under Article 21 GDPR' : 'Widerspruchsrecht nach Art. 21 DSGVO'}
        </h3>
        <p>
          {english
            ? 'You can object at any time on grounds relating to your particular situation where we process data under Article 6(1)(f). We then stop processing it unless we demonstrate compelling legitimate grounds that override your interests, rights and freedoms or need it to establish, exercise or defend legal claims. Send your objection to the controller using the contact details above.'
            : 'Du kannst aus Gründen, die sich aus deiner besonderen Situation ergeben, jederzeit gegen eine Verarbeitung nach Art. 6 Abs. 1 lit. f Widerspruch einlegen. Wir stellen die Verarbeitung dann ein, sofern keine zwingenden schutzwürdigen Gründe überwiegen oder wir die Daten zur Geltendmachung, Ausübung oder Verteidigung von Rechtsansprüchen benötigen. Deinen Widerspruch kannst du an den oben genannten Verantwortlichen richten.'}
        </p>
      </section>
    </section>
  );
}
