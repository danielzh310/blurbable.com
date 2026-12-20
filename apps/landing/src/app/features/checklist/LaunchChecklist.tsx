import { retentionPolicy } from '../../siteDetails';
import { ProviderReview } from './ProviderReview';

const checks = [
  [
    'privacy policy',
    'demo notice reviewed',
    'owner reviewed the short notice for this release: local demo content, hosting connection data, gmail correspondence, retention criteria, rights, and 18+ audience. public identity is blurbable with its contact inbox; no personal name or location is added. signup remains paused.',
    '#privacy',
  ],
  [
    'terms of service',
    'demo terms reviewed',
    'short terms cover the free experimental demo, fictional activity, temporary content, acceptable use, ownership, and preserved legal rights. broader app/signup terms need review when those services exist.',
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
    'needs signup backend',
    'local join first validates email, then shows an unchecked, required 18+ confirmation in the same dialog. confirmation stays disabled until checked; no email is submitted before confirmation. a clear beta-email purpose accompanies the buttons, with terms and privacy links. testing sends and saves nothing; production stays paused. backend validation, confirmation, and consent records still need implementation.',
    '#join',
  ],
  [
    'no unnecessary data',
    'implemented',
    'no signup or contact-submission endpoint. the contact composer asks only for a topic and message; visitors send requests using their own email app. support correspondence reaches the disclosed gmail inbox. no birthday, identity document, card, contacts, or account requested. future eligibility confirmation should use a boolean.',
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
    '18+ confirmed; needs backend validation',
    'the preview asks for the requested 18+ self-declaration after valid email entry and before any submission. it does not verify age or provide a neutral age screen. review age-screening adequacy and underage handling, and implement independent server validation before collection. the checkbox is not a compliance guarantee.',
    '#privacy',
  ],
  [
    'email unsubscribe',
    'needs signup backend',
    'verify a global unsubscribe link in every marketing template, genuine sender identity and required postal details; test delivery, unsubscribe, and suppression. website code cannot change the email templates.',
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
    'contact configured; workflow needs testing',
    'owner confirms inbox receipt and replies work. the local contact form prepares editable question, privacy, deletion, and unsubscribe emails; it does not send them. repeated draft launches have a ten-second client cooldown, not server-side spam protection. test the full request-handling and deletion process before collection resumes.',
    '#contact',
  ],
] as const;

/** Local reviewer view, excluded from the production navigation and router. */
export function LaunchChecklist() {
  return (
    <article className="text-page legal-page checklist-page">
      <h1 className="page-title">before reopening signup</h1>
      <p>
        20-point review · november 4, 2026 · landing page and frozen web demo
        only.
      </p>
      <p className="policy-draft">
        this is a working checklist, not a certification. signup is paused in
        the live website. reviewed demo notices are included in this release;
        this operational checklist is available only in local development. the
        mobile app is outside this review.
      </p>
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
          local join preview includes the privacy link and a clear purpose
          statement. update the published privacy notice for real collection
          before enabling the form.
        </li>
        <li>
          joining is the beta-email signup action, with “join for beta emails.
          unsubscribe anytime.” beside the button. store the purpose text,
          wording/version, and action with the subscriber; do not bundle
          unrelated marketing. live emails still require a working unsubscribe
          flow.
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
          build double opt-in with expiring confirmation tokens. store consent
          wording/version, confirmation time, and expiry in the backend. keep
          credentials server-side, protect admin access, and rate-limit signup.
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
          configure expiry from submission/confirmation dates: unconfirmed
          entries within {retentionPolicy.unconfirmedDays} days; confirmed
          entries within {retentionPolicy.confirmedMonths} months, or within{' '}
          {retentionPolicy.closedWaitlistDays} days after the waitlist closes,
          whichever is sooner. do not use open/click tracking to extend expiry.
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
          contacts. mark retentionReviewed true only once these procedures work;
          choosing a policy does not implement deletion or scheduled cleanup.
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
