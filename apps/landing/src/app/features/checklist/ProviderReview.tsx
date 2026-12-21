/** Local-only evidence and account checks; never presented as a compliance certification. */
export function ProviderReview() {
  return (
    <section aria-labelledby="provider-review-title">
      <h2 id="provider-review-title">provider review · december 20, 2026</h2>
      <p>
        reviewed source code, production dependencies, provider documentation,
        and public website behavior. account dashboards are not connected here;
        access controls and provider-side settings remain unverified.
      </p>
      <div
        className="table-scroll"
        tabIndex={0}
        aria-label="provider review table"
      >
        <table>
          <caption>
            what is used now, and what still needs account access
          </caption>
          <thead>
            <tr>
              <th>provider</th>
              <th>current role and evidence</th>
              <th>unverified account settings</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">vercel</th>
              <td>
                website and demo hosting. public https and security headers
                checked; assets load from the site itself. connection data is
                processed even without an analytics script.{' '}
                <a href="https://vercel.com/legal/privacy-notice">
                  privacy notice
                </a>
              </td>
              <td>
                account mfa, collaborators, integrations, log drains, analytics
                settings, and actual log retention/access.
              </td>
            </tr>
            <tr>
              <th scope="row">supabase</th>
              <td>
                row-level security is enabled and both browser roles are
                blocked. the local endpoint connected to the hosted table over
                verified tls. signup, confirmation, duplicate handling,
                concurrent limits, suppression and manual cleanup passed. hourly
                cleanup ran successfully twice on december 20.
              </td>
              <td>
                verify the deployed function’s connection, project access, log
                retention and backups. keep monitoring scheduled runs.
              </td>
            </tr>
            <tr>
              <th scope="row">resend</th>
              <td>
                sends html and plain-text waitlist receipts. production uses a
                signed unsubscribe link. test receipts route unsubscribe
                requests to the project inbox.
              </td>
              <td>
                verify the sending domain, restrict the sending key, keep open
                and click tracking off, check message retention and test
                delivery to an inbox you control.{' '}
                <a href="https://resend.com/docs/dashboard/domains/introduction">
                  domain setup
                </a>
              </td>
            </tr>
            <tr>
              <th scope="row">google / gmail</th>
              <td>
                contact correspondence only. inbox receipt and replies confirmed
                by the owner. no google embed or sdk in the site. sending email
                shares the sender address, message, and chosen attachments.{' '}
                <a href="https://policies.google.com/privacy">privacy policy</a>
              </td>
              <td>
                two-step verification, recovery, forwarding, connected apps,
                mailbox cleanup, and the public sender name/signature. use the
                project identity for replies, not personal details.{' '}
                <a href="https://support.google.com/mail/answer/8158?hl=en">
                  sender-name settings
                </a>
              </td>
            </tr>
            <tr>
              <th scope="row">squarespace domains</th>
              <td>
                domain registration and dns. root a record verified at
                216.198.79.1; root https redirects to www. no squarespace
                tracking code is included in the demo.
              </td>
              <td>
                account access, two-step verification, and registration privacy
                settings.
              </td>
            </tr>
            <tr>
              <th scope="row">github</th>
              <td>
                source repository and deployment integration. no github script
                or visitor-data submission is included in the website.
              </td>
              <td>
                repository collaborators, deployment-app access, and account
                security.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        react, lucide icons, source sans 3, and the sample photo are bundled
        locally. viewing them does not require requests to their upstream hosts.
        no payment processor or marketing delivery service is configured. brevo
        account closure was confirmed by the owner; erasure of any earlier
        records is not independently verified.
      </p>
      <h2>handling an email request</h2>
      <ol>
        <li>
          record the request and receipt date privately; do not add it to a
          marketing list.
        </li>
        <li>
          acknowledge it from the project inbox and clarify only what is
          necessary.
        </li>
        <li>
          verify the requester controls the address. in a private terminal in
          apps/landing, run <code>npm run waitlist:request</code>. enter the
          verified address at the prompt. press enter to leave it unchanged. for
          a removal request, type <code>REMOVE</code> to remove the signup and
          stop beta emails. check inbox and provider records separately.
        </li>
        <li>
          explain the outcome within applicable deadlines. remove unneeded data,
          including trash where appropriate; provider backups may follow their
          own schedules. never claim that closing the old provider verified
          erasure.
        </li>
      </ol>
      <p>
        the waitlist has server-side rate limits. contact drafts still use a
        browser cooldown. practice the mailbox workflow and review the hourly
        cleanup history before opening signups.
      </p>
    </section>
  );
}
