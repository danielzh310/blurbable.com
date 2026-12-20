# Landing page

Run `npm install` and `npm run dev` from this directory. Run `npm run build`
to generate the static site in `dist/`, and `npx tsc --noEmit` to check types.

Use Node.js 20 or newer for the current build tooling. Tailwind CSS 4 targets
Safari 16.4+, Chrome 111+, and Firefox 128+; older browsers are not supported.

## Where to edit

| Area | Source |
| --- | --- |
| Landing pages and dialogs | `src/app/features/` groups home, demo, updates, signup, legal, and the local checklist. |
| Site navigation | `src/app/shell/` contains the header and footer. `src/app/App.tsx` connects routes and dialogs. |
| Interactive demo | `../web/features/` groups each screen's HTML, JavaScript, and CSS. For example, edit the message field in `chats/chat-composer.js` and `chats/chat-composer.css`. |
| Shared demo behavior | `../web/shared/` contains controls and DOM helpers, `../web/data/` holds demo state, and `../web/preview/` owns the device frame and simulated keyboard. |
| Demo layout and startup | `../web/shell/document.html` lists feature fragments in display order. `../web/app.js` starts the demo. |

After editing the demo, run `npm run demo:sync` here. It assembles the standalone `../web/index.html` and updates the landing page's `public/demo/` snapshot. Run `npm run build` to refresh the production preview in `dist/`.

## Preview on your phone

Run `npm run dev:mobile` from this directory. Keep the terminal open and connect
your phone to the same Wi-Fi as your computer. Open the **Network** URL Vite
prints (port 5174) in your phone's browser. Edits update automatically.
On the computer, open `http://localhost:5174`. Press Ctrl+C to stop the server.
Use this development server only on a trusted local network, never for public hosting.
If Windows asks, allow Node.js access on your private network.

## Beta signup

Signup is paused. The previous external form, fallback URL, CAPTCHA integration,
consent popup, and third-party frame permission have been removed. The Join page
is an informational placeholder; it does not collect or submit email addresses.
The old signup preference is cleared on landing-page load.

The future first-party signup needs a server endpoint, restricted database,
18+ confirmation, consent records, double opt-in, abuse protection, email delivery,
unsubscribe/suppression, and tested expiry/deletion jobs. API keys belong only on
the server. No replacement provider or backend has been configured yet.

Review the 20-item checklist at `http://127.0.0.1:5174/#checklist` after starting
`npm run dev -- --port 5174`. This route is local-only. `src/app/siteDetails.ts`
records outstanding setup; changing flags does not implement a signup backend.

The previous provider account, any stored contacts, and previously shared public
form URLs must be retired separately. Removing this integration does not delete
contacts or deactivate a form hosted elsewhere. Preserve necessary suppression
records and verify any migration/deletion before closing the account.

## Production domains and security

Production is hosted on Vercel at `https://www.blurbable.com`. Add both
`www.blurbable.com` and `blurbable.com` under the same project's **Settings >
Domains**. Set the root domain to redirect permanently to
`https://www.blurbable.com`. Use the DNS records Vercel currently recommends
for this project; do not guess new DNS addresses.

Both names need valid TLS certificates, including the redirecting root domain.
A redirect in `vercel.json` cannot repair a certificate: TLS validation happens
before the browser receives the redirect. Vercel provisions certificates after
domain verification succeeds. Wait for both domains to show valid configuration
and certificates, then verify without disabling certificate validation:

```powershell
curl.exe -I https://blurbable.com
curl.exe -I https://www.blurbable.com
curl.exe -IL http://blurbable.com
```

The root domain should redirect to HTTPS on `www`, which should return 200.
Vercel supplies HTTPS enforcement and HSTS. The app's `vercel.json` additionally
restricts scripts, styles, frames, and browser permissions and prevents framing
the landing page. Fonts are self-hosted with their license notices. Its CSP
permits only same-origin frames for the bundled demo, with no external signup
host permitted. Keep this policy in sync with any future integrations.

These production headers apply on deployment, not through the Vite dev server.
After deployment, verify headers and test the carousel, navigation, and paused
signup page. Future signup must pass end-to-end confirmation, unsubscribe, and
deletion tests before launch. Never put private API credentials in client code.
