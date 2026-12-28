/** The same launch note follows the desktop button and the mobile text link. */
export function WaitlistLink({ mobile = false }: { mobile?: boolean }) {
  const noteId = mobile ? 'mobile-launch-note' : 'hero-launch-note';
  return (
    <div className={mobile ? 'mobile-join' : 'hero-join'}>
      <a
        href="/join"
        className={mobile ? 'demo-join-link' : 'primary-button hero-cta'}
        aria-haspopup="dialog"
        aria-controls="join-dialog"
        aria-describedby={noteId}
      >
        join the waitlist
      </a>
      <span className="launch-note" id={noteId}>
        launching first in the u.s.
      </span>
    </div>
  );
}
