# Landing page

Run `npm ci` and `npm run dev` from this directory. Run `npm run build`
to generate the static site in `dist/`, and `npx tsc --noEmit` to check types.
Use Node.js 20 or newer. Tailwind CSS 4 targets Safari 16.4+, Chrome 111+,
and Firefox 128+.

## Phone preview

Run `npm run dev:mobile` and open the Network URL on a phone connected to
the same trusted Wi-Fi. On the computer, open `http://localhost:5174`.
The narrow landing page opens the full demo only when requested.

## Signup

Signup is paused. Join opens a short informational dialog on the same page.
The site has no email input or signup submission endpoint.

## Demo and icons

The vanilla demo source is in `apps/web`. Run `npm run demo:sync` to publish
an explicit snapshot into `public/demo`; normal builds use that snapshot.
This also generates the selected Lucide icons from the pinned local package.
Icon and font licenses ship in `public/licenses` and are linked from Credits.
The demo uses fictional activity and keeps edits in browser memory.

Production uses the Vercel settings in `vercel.json`. Deploy `dist/` as the
static output; do not expose the development server publicly.
