import { useState } from 'react';
import { retentionPolicy, siteDetails } from '../../siteDetails';
import { ContactForm } from './ContactForm';
import { CreditsPage } from './CreditsPage';

export const legalTabs = [
  'privacy',
  'terms',
  'refunds',
  'cookies',
  'contact',
  'accessibility',
  'credits',
] as const;
export type LegalTab = (typeof legalTabs)[number];

const titles: Record<LegalTab, string> = {
  privacy: 'privacy policy',
  terms: 'terms of service',
  refunds: 'refund policy',
  cookies: 'cookies & storage',
  contact: 'contact & data requests',
  accessibility: 'accessibility',
  credits: 'licenses & credits',
};

// Existing subscribers still need the disclosures when new requests are paused.
const acceptingSignups = import.meta.env.WAITLIST_MODE === 'open';

function WaitlistPrivacy() {
  return (
    <>
      <h2>what we ask for</h2>
      <p>
        your email address is the only contact detail we ask for on the
        waitlist. you also confirm you’re 18 or older. we don’t ask for your
        name, phone number or date of birth. we never sell your email address or
        other personal information.
      </p>
      <h2>what we’ll email you</h2>
      <p>
        we send a verification link, a receipt when you join and an invite if a
        spot opens for you. we may also send occasional updates about changes to
        privacy settings, features we’ve added and what we’re building behind
        the scenes. we don’t send a newsletter.
      </p>
      <p>
        you can unsubscribe anytime. if you joined under an earlier notice,
        we’ll stick to the emails you agreed to receive.
      </p>
      <h2>how signup works</h2>
      <p>
        we use supabase to store your email address, your 18+ declaration, your
        request for beta emails and the version of the notice you accepted. we
        record when you sign up, when you confirm, when we send a receipt and
        when your entry expires.
      </p>
      <p>
        we send a link through resend to verify your email. confirm within 24
        hours to join. for new requests, we may send one reminder about four
        hours before the link expires. we record reminder attempts and delivery
        status. if you don’t confirm, we remove the request during hourly
        cleanup and you won’t be added to the waitlist or receive updates. if
        you previously unsubscribed, you stay unsubscribed until you confirm and
        won’t receive a reminder. resend receives the address and email
        contents, including links.
      </p>
      <p>
        new signups are limited to u.s. networks. we use the country vercel
        estimates from your network address and vercel botid to check for
        automated requests. this check uses browser and network signals and
        doesn’t ask for your precise location. our security reports use counts
        and reason labels without email addresses or ip addresses.
      </p>
      <p>
        to limit repeated requests, we use temporary coded identifiers derived
        from your email and network address. the email counter expires after one
        hour. network counters for signup and email links expire after ten
        minutes. personal gmail addresses with different dots or plus tags share
        a counter. the counters don’t store the original addresses.
      </p>
      <h2>leaving the waitlist</h2>
      <p>
        unconfirmed requests expire after 24 hours. confirmed waitlist entries
        expire after {retentionPolicy.joinedMonths} months or{' '}
        {retentionPolicy.closedWaitlistDays} days after the waitlist closes,
        whichever comes first. cleanup runs hourly to remove expired entries and
        counters.
      </p>
      <p>
        use the unsubscribe link or <a href="/contact">contact us</a> to stop
        beta emails. we remove your waitlist entry and keep a coded identifier
        of the address and the opt-out date for as long as needed to prevent
        further beta emails. you can also ask us to delete your data. provider
        logs and backups may follow separate retention schedules.
      </p>
    </>
  );
}

export function LegalPage({ page }: { page: LegalTab }) {
  const [reset, setReset] = useState(false);

  if (page === 'credits') return <CreditsPage />;

  return (
    <article className="text-page legal-page">
      <h1 className="page-title">{titles[page]}</h1>
      <p className="small-copy">
        {page === 'privacy' || page === 'terms'
          ? `${siteDetails.policyEdition} edition · effective ${siteDetails.policyEffectiveDate}`
          : page === 'cookies'
            ? 'updated december 28, 2026'
            : 'updated november 4, 2026'}
      </p>
      {import.meta.env.DEV && <p className="small-copy">local preview</p>}

      {page === 'privacy' && (
        <>
          <p>
            blurbable is an independently run project. this notice covers our
            website, interactive demo and beta waitlist.{' '}
            {!acceptingSignups && 'public signups are paused. '}
            the demo has no real social accounts or payments. contact us at{' '}
            <a href={'mailto:' + siteDetails.contactEmail}>
              {siteDetails.contactEmail}
            </a>
            .
          </p>

          <WaitlistPrivacy />
          <h2>what stays on your device</h2>
          <p>
            demo profiles, posts, and activity are fictional. text, profile
            edits, and photos you add stay in browser memory and reset when the
            demo reloads. the demo does not upload them. your chosen theme can
            stay in browser storage until you clear it. please avoid entering
            sensitive information or other people’s personal details.
          </p>

          <p>
            automatic appearance estimates daylight from your browser’s time
            zone. if you choose “use my location,” the demo asks your browser
            for one location reading and rounds it to estimate sunrise and
            sunset. the demo keeps the rounded coordinates in memory only and
            doesn’t send them to blurbable or a map service. switch back to your
            time zone, choose light or dark, or reload to clear them.
          </p>

          <h2>hosting and providers</h2>
          <p>
            vercel hosts the site and processes connection information such as
            your ip address, approximate location derived from it, browser
            details, requested pages, and request times to deliver, maintain,
            and protect the service.
          </p>
          <p>
            we use vercel web analytics to count visits and see which pages
            people use. reports include page views, referring sites, approximate
            location, browser and device type. vercel uses a temporary
            identifier that expires after 24 hours. we don’t send form entries,
            email action links, demo messages or photos to analytics.{' '}
            <a href="https://vercel.com/docs/analytics/privacy-policy">
              how vercel measures visits
            </a>
            .
          </p>
          <p>
            google provides our gmail contact inbox. these providers may process
            information outside your country. their handling of service data,
            including logs and backups, follows their applicable terms and
            retention practices. read{' '}
            <a href="https://vercel.com/legal/privacy-notice">
              vercel’s privacy notice
            </a>{' '}
            and{' '}
            <a href="https://policies.google.com/privacy">
              google’s privacy policy
            </a>
            .
          </p>

          <h2>when you email us</h2>
          <p>
            the contact form prepares an editable draft in your email app. this
            website does not send or persist that message. if you send it, our
            gmail inbox receives your address, message, and any attachments you
            choose to include. we use correspondence to answer questions and
            handle requests, not to subscribe you to marketing. please do not
            send passwords or identity documents.
          </p>

          <h2>retention and your choices</h2>
          <p>
            we keep support correspondence only as needed to resolve the
            request, handle necessary follow-up, or meet a legal obligation. we
            do not sell personal information or use it for targeted advertising.
            we may disclose information when legally required or necessary to
            protect rights and security.
          </p>
          <p>
            depending on applicable law, you may request access, a copy,
            correction, deletion, objection to processing, withdrawal of
            consent, or an appeal of a response. email the address above. we
            will respond within applicable deadlines and explain any necessary
            verification or reason a request cannot be fulfilled. you may also
            contact your relevant privacy regulator. to clear the demo and its
            theme, visit <a href="/contact">contact &amp; data requests</a>.
          </p>
          <p>
            if you joined an earlier waitlist, use the same contact address for
            deletion requests or questions about that signup.
          </p>

          <h2>age and changes</h2>
          <p>
            this project is intended for adults aged {siteDetails.minimumAge}{' '}
            and older. we do not knowingly collect personal information from
            children under 13. contact us if you believe a child has sent us
            personal data so we can investigate and take appropriate action. we
            will update this notice before introducing materially different data
            uses.
          </p>
        </>
      )}

      {page === 'terms' && (
        <>
          <h2>trying blurbable</h2>
          <p>
            blurbable is a free, experimental website demo intended for adults
            aged {siteDetails.minimumAge} and older. its profiles, posts,
            counts, and activity are fictional. the demo takes no payments,
            requires no card, and starts no subscription.
          </p>
          <h2>beta waitlist</h2>
          <p>
            {!acceptingSignups && 'public signups are paused. '}
            joining is free and optional. new signups are limited to the u.s.
            use your own email address and confirm you’re at least{' '}
            {siteDetails.minimumAge}. we send a verification link and may send
            one reminder before it expires. when you confirm, you agree to a
            signup receipt, a beta invitation if a spot opens and occasional
            emails about privacy settings, new features and development. we
            don’t send a newsletter. you can unsubscribe at any time to leave
            the waitlist. joining does not guarantee access or a release date.
          </p>
          <h2>using the demo</h2>
          <p>
            you may explore the controls and create temporary demo content. do
            not attack the service, misuse personal information, or infringe
            others’ rights. content resets when the demo reloads; do not use it
            to store anything important. features and availability may change,
            and no launch date or beta access is guaranteed.
          </p>
          <h2>your content and our work</h2>
          <p>
            you retain your rights to content you create. the demo does not
            publish it to other users. blurbable’s original code, branding, and
            design remain protected under the repository license. reuse requires
            written permission and credit where that license requires it; credit
            alone is not permission. third-party materials retain their own
            licenses, listed in <a href="/credits">credits</a>.
          </p>
          <h2>privacy and questions</h2>
          <p>
            see our <a href="/privacy">privacy policy</a> for data handling and{' '}
            <a href="/contact">contact us</a> with questions. these terms do not
            exclude rights or liabilities that applicable law does not allow us
            to exclude. we will update this page when these terms change.
          </p>
        </>
      )}

      {page === 'refunds' && (
        <p>
          this demo is free. we collect no payments and create no subscriptions,
          so there is no demo payment to refund. any future paid offer will have
          its own pricing and refund terms before purchase. your statutory
          rights are unaffected.
        </p>
      )}

      {page === 'cookies' && (
        <>
          <h2>what this site stores</h2>
          <p>
            we use vercel web analytics to count page views without analytics
            cookies. we don’t use advertising cookies. the demo uses local
            storage for the theme you choose, under the key “blurbable-theme,”
            until you clear it. demo posts, edits, and selected photos stay in
            temporary browser memory until the demo reloads.
          </p>
          <p>
            when you request a signup link, vercel botid runs a browser check to
            protect the form against automated requests.
          </p>
          <h2>your choices</h2>
          <p>
            clear site storage in your browser or use the reset on our{' '}
            <a href="/contact">contact page</a>. the landing page also removes
            an obsolete signup preference when browser storage is available.
            opening an external link or email app is subject to that service’s
            own storage practices. we will review consent requirements before
            adding optional tracking or new integrations.
          </p>
        </>
      )}

      {page === 'contact' && (
        <>
          <p>
            blurbable is an independently run demo project. for questions,
            accessibility feedback, or personal-data requests, email{' '}
            <a href={'mailto:' + siteDetails.contactEmail}>
              {siteDetails.contactEmail}
            </a>
            .
          </p>
          {!import.meta.env.SSR && <ContactForm />}
          <h2>personal-data requests</h2>
          <p>
            tell us what you need: access, correction, deletion, withdrawal, or
            an appeal. where possible, write from the email address your request
            concerns. do not send passwords or identity documents. any
            additional verification should be proportionate to your request.
            opening a draft does not send a request; send the email from your
            email app.
          </p>
          <h2>clear this device’s demo</h2>
          <p>
            reloading the demo clears its temporary content. this button also
            removes its saved theme. it does not delete emails or earlier
            waitlist records; request those separately by email.
          </p>
          {!import.meta.env.SSR && (
            <button
              className="secondary-button"
              onClick={() => {
                try {
                  localStorage.removeItem('blurbable-theme');
                } catch {
                  // Reset the active demo even if browser storage is blocked.
                }
                window.dispatchEvent(new Event('blurbable-reset-demo'));
                setReset(true);
              }}
            >
              reset local demo and theme
            </button>
          )}
          {reset && (
            <p role="status">
              the embedded demo and saved theme have been reset. reload any
              separately opened demo tabs too.
            </p>
          )}
        </>
      )}

      {page === 'accessibility' && (
        <>
          <p>
            use tab and shift+tab to move between controls, enter or space to
            activate buttons, and escape to dismiss menus and supported
            overlays. the site respects reduced-motion settings and includes
            visible keyboard focus and labeled controls.
          </p>
          <p>
            accessibility is ongoing work. real-device screen-reader testing
            remains to be completed. if something prevents you from using the
            site, <a href="/contact">let us know</a>.
          </p>
        </>
      )}
    </article>
  );
}
