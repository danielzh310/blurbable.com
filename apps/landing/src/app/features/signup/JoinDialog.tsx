import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { WaitlistForm } from './WaitlistForm';

/** Join is an overlay, so the page and its interactive demo stay mounted. */
export function JoinDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!open) return;
    const popup = dialog.current!;
    let opener = document.activeElement as HTMLElement | null;
    if (opener?.closest('.mobile-menu'))
      opener = document.querySelector('.menu-toggle');
    const scrollY = window.scrollY;
    const previous = {
      position: document.body.style.position,
      top: document.body.style.top,
      width: document.body.style.width,
      overflow: document.body.style.overflow,
    };
    Object.assign(document.body.style, {
      position: 'fixed',
      top: `-${scrollY}px`,
      width: '100%',
      overflow: 'hidden',
    });
    popup.showModal();
    const anchor = opener?.getBoundingClientRect();
    popup.style.transformOrigin =
      anchor?.width && opener !== document.body
        ? `${anchor.left + anchor.width / 2 - popup.offsetLeft}px ${anchor.top + anchor.height / 2 - popup.offsetTop}px`
        : 'center';
    return () => {
      popup.close();
      Object.assign(document.body.style, previous);
      window.scrollTo({ top: scrollY, behavior: 'instant' });
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <dialog
      ref={dialog}
      id="join-dialog"
      className="join-dialog"
      aria-labelledby="join-title"
      aria-describedby="join-description"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          onClose();
      }}
    >
      <button
        className="join-close"
        type="button"
        aria-label="close join"
        onClick={onClose}
      >
        <X size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <WaitlistForm open={open} onDismiss={onClose} />
    </dialog>
  );
}
