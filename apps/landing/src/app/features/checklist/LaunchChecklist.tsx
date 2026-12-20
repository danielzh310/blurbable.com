import { retentionPolicy } from '../../siteDetails';
import { ProviderReview } from './ProviderReview';

const checks = [
  [
    'privacy policy',
    'signup draft needs review',
    'the published notice covers the demo and contact inbox. the local draft adds waitlist data, service providers, retention and opt-outs. confirm the provider settings before publication.',
    '#privacy',
  ],
  [
    'terms of service',
    'signup draft needs review',
    'the local draft adds optional signup, age eligibility, email confirmation and unsubscribe to the reviewed demo terms. access and timing are not guaranteed.',
    '#terms',
  ],
  [
    'refund policy',
    'demo notice ready; no payments',
    'free beta confirmed by owner. no payment collection, fees, card requirement, or subscription found. refund-policy text is included in this release.',
    '#refunds',
  ],
  [
    'cookie policy',
    'demo notice ready',
    'current storage is limited to the demo theme and temporary demo content. the cookie notice and obsolete signup-preference cleanup are included in this release.',
    '#cookies',
  ],
  [
    'cookie consent popup',
    'removed with external signup',
    'no optional signup integration, advertising, or analytics remains to enable. review consent needs before adding new services.',
    '#cookies',
  ],
  [
    'form consents',
    'confirmation tested with sample addresses',
    'the form waits for the 18+ declaration. the server records the request and consent version. confirmation requires a separate action from the email link. real delivery and final consent review are pending.',
    '#join',
  ],
  [
    'no unnecessary data',
    'implemented',
    'the waitlist endpoint accepts only an email and two yes/no confirmations. the contact composer asks only for a topic and message. visitors send requests using their own email app to the disclosed gmail inbox.',
    '#privacy',
  ],
  [
    'third-party SDK audit',
    'source and public behavior reviewed; account settings unverified',
    'provider inventory and evidence are below. runtime uses local react/lucide assets and self-hosted media. no analytics or advertising sdk found. vercel hosting and gmail correspondence are disclosed. private account access, integrations, log retention, and mailbox procedures cannot be verified from public site behavior.',
    '#privacy',
  ],
  [
    'remove dark patterns',
    'implemented',
    'no forced subscription to browse, hidden rejection, scarcity timer, or automatic purchase. privacy and storage links are available in the footer and phone navigation.',
    '#cookies',
  ],
  [
    'remove hidden fees',
    'implemented',
    'free beta is stated. no checkout, payment SDK, trial conversion, renewal, or pricing flow exists.',
    '#refunds',
  ],
  [
    'remove fake reviews',
    'implemented',
    'no customer testimonials found. profiles and activity are sample scenarios in the interactive preview; privacy and terms explain their fictional nature and temporary storage. repeated disclosure lines have been removed from the phone interface.',
    '#home',
  ],
  [
    'remove unsupported claims',
    'reviewed',
    'demo described as experimental; no security/compliance certification or guaranteed release date. 24-hour and private-journal behavior is distinguished from the local session reset.',
    '#terms',
  ],
  [
    'accessibility: alt text',
    'reviewed',
    'bundled forest image has a scene description; uploaded demo photos have a generic description. decorative icons use aria-hidden. the future signup form needs independent testing.',
    '#accessibility',
  ],
  [
    'color contrast',
    'implemented',
    'landing text and button boundaries use contrast-tested colors. demo photo captions now have a darker backing; tag-removal icons have full contrast. input focus is visible. this is not a full WCAG certification.',
    '#accessibility',
  ],
  [
    'keyboard navigation',
    'implemented',
    'skip link, visible focus, menus with escape, focus on page navigation, chat navigation, and demo dialog handling reviewed. real screen-reader/mobile testing remains.',
    '#accessibility',
  ],
  [
    'business details',
    'project identity confirmed for demo',
    'owner runs the project personally and explicitly requests that personal identity and location stay out of policy text. public contact is blurbable.contact@gmail.com. no registered company is claimed. assess any additional identification duties before a broader service launch. marketing emails remain paused without required sender details.',
    '#contact',
  ],
  [
    'children’s data / age consent',
    'server checks the declaration',
    'the endpoint requires an affirmative 18+ declaration. the person’s actual age remains unverified. review age screening and known-underage handling before collection.',
    '#privacy',
  ],
  [
    'email unsubscribe',
    'opt-out and suppression tested',
    'the confirmation email includes an unsubscribe link. tests verified removal and suppression of repeat requests. check a real inbox, sender details, postal requirements and every future marketing template before sending.',
    '#contact',
  ],
  [
    'font and image licenses',
    'implemented',
    'Source Sans 3 is self-hosted with Adobe’s OFL notice. React, React DOM, and Scheduler notices bundled. Lucide ISC and inherited Feather MIT notices included. Unsplash forest provenance and license disclosed separately from original proprietary assets.',
    '#credits',
  ],
  [
    'data deletion request',
    'single-address removal tested',
    'the contact form opens an email draft. the private terminal tool removed a test signup and its email counter on supabase while preserving an opt-out. still rehearse the full inbox, verification, provider review and response process.',
    '#contact',
  ],
] as const;

/** Local reviewer view, excluded from the production navigation and router. */
export function LaunchChecklist() {
  return (
    <article className="text-page legal-page checklist-page">
      <h1 className="page-title">before reopening signup</h1>
      <p>
        20-point review · december 20, 2026 · landing page, demo and waitlist
      </p>
      <p className="policy-draft">
        this is a working checklist, not a certification. signup is paused in
        the live website. reviewed demo notices are included in this release;
        this operational checklist is available only in local development. the
        mobile app is outside this review.
      </p>
      <h2>next steps for email</h2>
      <ol>
        <li>
          create a <a href="https://resend.com/signup">resend account</a> and
          add <code>mail.blurbable.com</code> under{' '}
          <a href="https://resend.com/domains">domains</a>. copy its sending
          records into squarespace dns. leave the website and existing inbox
          records alone. verify the domain with tracking off.
        </li>
        <li>
          create a <a href="https://resend.com/api-keys">sending key</a>{' '}
          restricted to that domain. in vercel, set <code>RESEND_API_KEY</code>{' '}
          and <code>WAITLIST_FROM</code> for the preview. use a sender such as{' '}
          <code>blurbable &lt;beta@mail.blurbable.com&gt;</code>. replies go to
          the project contact inbox.
        </li>
        <li>
          check <code>POSTGRES_URL</code> and set three distinct random secrets
          for <code>WAITLIST_LINK_SECRET</code>,{' '}
          <code>WAITLIST_RATE_LIMIT_SECRET</code> and{' '}
          <code>WAITLIST_SUPPRESSION_SECRET</code>. keep them server-side.
          protect the suppression key so existing opt-outs keep working.
        </li>
        <li>
          in the preview environment only, set <code>WAITLIST_MODE=verify</code>{' '}
          and <code>WAITLIST_TEST_RECIPIENT</code> to one test inbox you
          control. redeploy and use the unique deployment url. test delivery,
          confirmation, opt-out and a second signup attempt. keep{' '}
          <code>WAITLIST_TEST_MODE</code> off vercel.
        </li>
        <li>
          after reviewing the notices and sender requirements, configure the
          production secrets and sender. leave the test recipient unset. set{' '}
          <code>WAITLIST_MODE=open</code> in production and redeploy. to pause
          new requests, set <code>WAITLIST_MODE=paused</code> and redeploy. keep
          the link key and database connected for opt-outs.
        </li>
      </ol>
      <ol className="audit-list">
        {checks.map(([title, status, detail, href], index) => (
          <li key={title}>
            <div className="audit-heading">
              <h2>
                {index + 1}. {title}
              </h2>
              <span className="audit-status">{status}</span>
            </div>
            <p>{detail}</p>
            <a href={href}>review page</a>
          </li>
        ))}
      </ol>
      <h2>demo release and remaining checks</h2>
      <ul>
        <li>
          the owner approved publishing the short demo notices and contact page
          under the blurbable project identity. future signup plans are excluded
          from the current demo notice; support emails sent to gmail are
          included.
        </li>
        <li>
          inbox receipt and replies are confirmed by the owner. confirm two-step
          verification and practice handling a data request without collecting
          unnecessary details. the contact form opens email drafts only; any
          future submission endpoint needs server-enforced rate limits.
        </li>
        <li>
          account-side provider checks remain unverified as detailed below.
          complete real-device voiceover and talkback checks.
        </li>
        <li>
          root-domain https verified on november 4, 2026 after the owner added
          blurbable.com in vercel: certificate verification passes, the root
          returns a 308 redirect to https://www.blurbable.com/, and www returns
          200. public dns also confirms the owner updated the root a record to
          vercel’s recommended address, 216.198.79.1.
        </li>
      </ul>
      <ProviderReview />
      <h2>our signup system: before enabling collection</h2>
      <ol>
        <li>
          review the local privacy and terms drafts. confirm provider details
          and publish the updated notices before enabling collection.
        </li>
        <li>
          joining is the beta-email signup action, with “join for beta emails.
          unsubscribe anytime.” beside the button. the database records this
          request as beta-emails-v1. review the exact wording before launch.
        </li>
        <li>
          after valid email entry, the requested 18+ checkbox starts unchecked
          and gates final confirmation. no email is submitted before this
          confirmation. it is a self-declaration rather than a neutral age
          screen or identity verification. review screening adequacy and
          known-underage handling before collection; independently validate
          eligibility on the server. no birth date or identity document is
          requested here.
        </li>
        <li>
          signed links expire within 24 hours. supabase tests verified only one
          concurrent confirmation succeeds and expired links are rejected. set
          separate server secrets for links, abuse limits and opt-outs on
          vercel.
        </li>
        <li>
          the test endpoint limits each email to three attempts per hour and
          each ipv4 address or ipv6 /64 to ten per ten minutes. concurrent tests
          passed on supabase. before launch, set the rate limit secret on vercel
          and check forwarded addresses there. temporary identifiers and cleanup
          are disclosed in the local privacy draft.
        </li>
        <li>
          leave email open/click tracking off. review the selected delivery and
          database services, log retention, and any spam-protection tools before
          use.
        </li>
        <li>
          set a real sender/reply-to inbox and required postal details. add
          global unsubscribe to every marketing template.
        </li>
        <li>
          send a test to an address you control, complete confirmation,
          unsubscribe, and verify suppression. separately test a deletion
          request.
        </li>
        <li>
          hourly cleanup is scheduled on supabase. requests expire after{' '}
          {retentionPolicy.unconfirmedDays} days and confirmed entries after{' '}
          {retentionPolicy.confirmedMonths} months. set closed_at when closing
          the waitlist to cap retention at {retentionPolicy.closedWaitlistDays}{' '}
          more days. two hourly runs succeeded on december 20 with no failures.
          keep monitoring the schedule.
        </li>
        <li>
          separate permanent deletion from blocklisting. verify a minimal,
          lawful suppression process before deleting opted-out contacts so
          imports cannot resubscribe them. document necessary consent/request
          records and provider backup/log retention; avoid routine list exports.
        </li>
        <li>
          assign a person to handle requests without undue delay, targeting{' '}
          {retentionPolicy.requestTargetDays} days from receipt or any shorter
          legal deadline. verify the inbox, proportional verification, deletion,
          response, and appeal process. test expiry using disposable test
          contacts. review the complete workflow before opening signup.
        </li>
        <li>
          the owner confirmed the previous provider account is closed. if it
          held earlier contacts, confirm their deletion or documented retention
          separately; account closure alone does not verify data erasure.
        </li>
      </ol>
      <h2>reference material</h2>
      <ul>
        <li>
          <a href="https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business">
            FTC: commercial email requirements
          </a>
        </li>
        <li>
          <a href="https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions">
            FTC: children’s data requirements
          </a>
        </li>
        <li>
          <a href="https://www.w3.org/WAI/WCAG22/quickref/">
            W3C: WCAG 2.2 reference
          </a>
        </li>
      </ul>
    </article>
  );
}
