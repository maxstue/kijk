export function PrivacyDataProcessing() {
  return (
    <>
      <PrivacySignIn />
      <section className='space-y-3'>
        <h3 className='font-semibold'>Spaces and visibility</h3>
        <p>
          Everyone has an unshared personal space. Members of shared spaces see shared data, including its history,
          according to their role. Private accounts, their transactions and imports, and private budgets and
          categorization rules are visible only to their owner. Shared categorization rules apply throughout the space;
          members can see the counterparty name in those rules. Leaving or being removed deletes the member’s private
          data in that space and leaves shared data available to the remaining members.
        </p>
      </section>
      <PrivacyInvitations />
      <section className='space-y-3'>
        <h3 className='font-semibold'>Consumption, finances and bank imports</h3>
        <p>
          We store the resources, meter readings, costs, limits, categories, budgets, accounts and transactions you
          enter or import. Transactions include dates, amounts, currency, counterparties, cleaned payment descriptions,
          status and categories. For bank accounts we keep the account name and at most the last four IBAN characters.
          Transactions can reveal information about health, religion, politics or union membership. We ask for explicit
          consent before the first bank import, use the data for your budgets and statistics, and stop bank imports if
          you withdraw consent. Previously imported transactions remain until you delete them or your account.
        </p>
        <p>
          Bank CSV files are processed in the background and stored encrypted. We delete the file and review rows when
          the import completes or is cancelled. Hourly cleanup removes leftovers from closed imports and files that
          expire after 24 hours. We remove IBANs, card numbers, reference numbers and e-mail addresses from payment
          descriptions. Counterparty IBANs, creditor identifiers and mandate references are kept only as keyed hashes to
          match later imports and preserve corrections. You can shorten or remove payment descriptions and choose
          stricter settings that also replace private names and omit counterparty hashes.
        </p>
      </section>
      <section className='space-y-3'>
        <h3 className='font-semibold'>AI in bank imports</h3>
        <p>
          Server-side AI is disabled. Kijk currently sends no bank data to Mistral AI SAS (France). The former
          integration used masked column patterns for format recognition and selected, reduced booking text for category
          suggestions with consent.{' '}
          <a className='underline' href='https://legal.mistral.ai/terms/privacy-policy/'>
            Mistral AI privacy policy
          </a>
          .
        </p>
      </section>
    </>
  );
}

function PrivacySignIn() {
  return (
    <section className='space-y-3'>
      <h3 className='font-semibold'>Account and sign-in</h3>
      <h4 className='font-semibold'>Clerk, Inc. (United States)</h4>
      <p>
        Clerk processes your e-mail address and account and session identifiers to authenticate you (Art. 6(1)(b) GDPR).
        Your sign-in connection remains until you delete your Kijk account. Clerk’s data processing addendum provides
        standard contractual clauses for transfers where required.{' '}
        <a className='underline' href='https://clerk.com/legal/privacy'>
          Clerk privacy policy
        </a>
        .
      </p>
      <h4 className='font-semibold'>Google Ireland Limited (Ireland)</h4>
      <p>
        If you choose Google sign-in, Google provides your account identifier, e-mail address, name and available
        profile picture to Clerk to connect your account (Art. 6(1)(b) GDPR). Kijk does not request access to other
        Google services. Google determines the retention of its own account data and describes the EU–U.S. Data Privacy
        Framework and standard contractual clauses for international transfers.{' '}
        <a className='underline' href='https://policies.google.com/privacy'>
          Google privacy policy
        </a>
        .
      </p>
      <h4 className='font-semibold'>GitHub B.V. (Netherlands) / GitHub, Inc. (United States)</h4>
      <p>
        If you choose GitHub sign-in, GitHub shares account identifiers and available profile and e-mail data with Clerk
        to connect your account (Art. 6(1)(b) GDPR). GitHub determines the retention of its own account data. Its
        privacy statement describes the EU–U.S. Data Privacy Framework and standard contractual clauses.{' '}
        <a
          className='underline'
          href='https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement'
        >
          GitHub privacy statement
        </a>
        .
      </p>
    </section>
  );
}

function PrivacyInvitations() {
  return (
    <section className='space-y-3' id='invitations'>
      <h3 className='font-semibold'>Invitations to shared spaces</h3>
      <p>
        If you enable invitation emails, we share your verified account address with PostHog Cloud (EU) to send a
        generic inbox notice through Amazon SES. PostHog may associate the notice with a recipient profile based on your
        email address. Its delivery log shows the last 30 days. The notice contains no space name, invitation token or
        sender details. This preference is separate from product analytics. You can turn off invitation emails in your
        privacy settings at any time without affecting your inbox.
      </p>
      <p>
        The person inviting you supplies your unique Kijk name or e-mail address. We use it to deliver an invitation
        tied to you. Existing accounts receive it in the inbox. If you have no account, Clerk, Inc. and its e-mail
        delivery subprocessor SendGrid (Twilio Inc., United States) process the address to send a sign-up link. The
        basis is the inviting member’s legitimate interest in sharing the space with you (Art. 6(1)(f) GDPR); Clerk’s
        standard contractual clauses apply where required. There is no public invitation page.{' '}
        <a className='underline' href='https://clerk.com/legal/subprocessors'>
          Clerk subprocessors
        </a>
        {' · '}
        <a className='underline' href='https://www.twilio.com/en-us/legal/privacy'>
          Twilio privacy policy
        </a>
        .
      </p>
      <p>
        For an e-mail invitation, Kijk stores a masked display and a keyed fingerprint for matching, and can link it to
        an account identifier. Invitees’ unregistered addresses are not stored in Kijk’s invitation records. The
        response to the sender does not reveal whether you have an account. Invitations expire after seven days. The
        hourly cleanup requests deletion at Clerk once an invitation is linked to an account, accepted, declined,
        revoked or expired, and retries failed requests. Kijk removes closed invitation records after 30 days once
        provider cleanup has succeeded.
      </p>
    </section>
  );
}
