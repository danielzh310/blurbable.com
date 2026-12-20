import { useEffect, useRef, useState, type FormEvent } from 'react';
import { siteDetails } from '../../siteDetails';

const requestTypes = [
  {
    id: 'question',
    label: 'a question',
    subject: 'a question about blurbable',
    message: 'hi blurbable,\n\ni have a question: ',
  },
  {
    id: 'privacy',
    label: 'privacy',
    subject: 'blurbable privacy request',
    message:
      'hi blurbable,\n\ni would like help accessing, correcting, or understanding the personal information associated with the email address i send this from.\n\nmy request: ',
  },
  {
    id: 'deletion',
    label: 'delete my data',
    subject: 'blurbable data deletion request',
    message:
      'hi blurbable,\n\nplease delete the personal information associated with the email address i send this from and stop marketing emails. please confirm the outcome and explain any information that must be retained.',
  },
  {
    id: 'unsubscribe',
    label: 'unsubscribe',
    subject: 'unsubscribe from blurbable emails',
    message:
      'hi blurbable,\n\nplease stop sending marketing emails to the email address i send this from. please confirm that i have been unsubscribed.',
  },
] as const;

// Only prevents repeated draft launches in this tab. This is not a server rate limit.
const draftCooldownMs = 10_000;
let lastDraftAt = 0;

export function ContactForm() {
  const [requestId, setRequestId] = useState<string>('question');
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');
  const [coolingDown, setCoolingDown] = useState(false);
  const cooldownTimer = useRef<number>();
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const request = requestTypes.find((item) => item.id === requestId)!;
  const message = messages[requestId] ?? request.message;

  useEffect(() => () => window.clearTimeout(cooldownTimer.current), []);

  function openDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (coolingDown || Date.now() - lastDraftAt < draftCooldownMs) {
      setStatus(
        'give your email app a moment to open. you can also email us directly.',
      );
      return;
    }
    lastDraftAt = Date.now();
    setCoolingDown(true);
    cooldownTimer.current = window.setTimeout(
      () => setCoolingDown(false),
      draftCooldownMs,
    );
    // No request is sent by the website. The visitor reviews and sends it in their mail app.
    const draft = document.createElement('a');
    draft.href = `mailto:${siteDetails.contactEmail}?subject=${encodeURIComponent(request.subject)}&body=${encodeURIComponent(message.trim())}`;
    draft.click();
    setStatus(
      'check your email app for the draft. review it and send when ready. this website has not sent a request.',
    );
  }

  async function copyMessage() {
    const text = `to: ${siteDetails.contactEmail}\nsubject: ${request.subject}\n\n${message.trim()}`;
    try {
      await navigator.clipboard.writeText(text);
      setStatus('message copied. paste it into an email and send it to us.');
    } catch {
      messageRef.current?.focus();
      messageRef.current?.select();
      setStatus(
        'select and copy the message, then email it to the address above.',
      );
    }
  }

  return (
    <form
      className="contact-form"
      onSubmit={openDraft}
      aria-labelledby="contact-form-title"
    >
      <h2 id="contact-form-title">how can we help?</h2>
      <p id="contact-form-help" className="small-copy">
        choose a topic and make the message yours. we’ll open a draft in your
        email app.
      </p>
      <fieldset className="contact-topics" aria-describedby="contact-form-help">
        <legend className="sr-only">what is your message about?</legend>
        {requestTypes.map((item) => (
          <label key={item.id} className="contact-topic">
            <input
              type="radio"
              name="request-type"
              value={item.id}
              checked={requestId === item.id}
              onChange={() => {
                setRequestId(item.id);
                setStatus('');
              }}
            />
            <span>{item.label}</span>
          </label>
        ))}
      </fieldset>
      <label className="contact-message-label" htmlFor="contact-message">
        your message
      </label>
      <textarea
        ref={messageRef}
        id="contact-message"
        name="message"
        rows={7}
        maxLength={1000}
        required
        value={message}
        aria-describedby="contact-message-help"
        onChange={(event) => {
          setMessages((current) => ({
            ...current,
            [requestId]: event.target.value,
          }));
          setStatus('');
        }}
      />
      <p id="contact-message-help" className="small-copy">
        no passwords or identity documents. this page does not send or save your
        message.
      </p>
      <div className="contact-actions">
        <button type="submit" className="primary-button" disabled={coolingDown}>
          open email draft
        </button>
        <button type="button" className="contact-copy" onClick={copyMessage}>
          copy message
        </button>
      </div>
      <p className="small-copy contact-status" role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
