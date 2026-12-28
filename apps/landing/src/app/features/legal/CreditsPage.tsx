/** Attribution shipped with the UI assets; policy drafts are published separately. */
export function CreditsPage() {
  return (
    <section className="text-page credits-page">
      <h1 className="page-title">credits</h1>
      <h2>icons</h2>
      <p>
        interface icons are from lucide, under the isc license, with mit notices
        for icons derived from feather. the full notices are included in the{' '}
        <a href="/licenses/lucide.txt">lucide license</a>.
      </p>
      <h2>type</h2>
      <p>
        source sans 3 by adobe is bundled under the{' '}
        <a href="/licenses/source-sans-3-OFL.txt">sil open font license 1.1</a>.
        the demo also uses fonts installed on your device.
      </p>
      <h2>demo photo</h2>
      <p>
        the forest photograph is a sample from unsplash, image
        photo-1441974231531-c6227db76b6e, used under the{' '}
        <a href="https://unsplash.com/license">unsplash license</a>.
      </p>
      <h2>software</h2>
      <p>
        react, react dom and the vercel analytics package use the mit license.
        bundled notices are included in{' '}
        <a href="/licenses/third-party-notices.txt">third-party notices</a>.
      </p>
      <p>
        the waitlist uses vercel botid under the{' '}
        <a href="https://vercel.com/legal/terms">vercel terms of service</a>.
      </p>
    </section>
  );
}
