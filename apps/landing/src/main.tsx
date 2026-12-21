import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App';
import { EmailAction, type EmailLink } from './app/features/signup/EmailAction';
import './styles/index.css';

// Retire the preference used by the removed external signup integration.
try {
  localStorage.removeItem('blurbable-privacy-v1');
} catch {
  // The demo also works when browser storage is unavailable.
}

// Keep the link in memory only. Opening a link never changes signup status.
const root = ReactDOM.createRoot(document.getElementById('root')!);
function renderPage() {
  const match = /^#(confirm|unsubscribe|rejoin)\/(.*)$/.exec(
    window.location.hash,
  );
  let link: EmailLink | undefined;
  if (match) {
    link = { action: match[1] as EmailLink['action'], token: match[2] };
    window.history.replaceState(null, '', window.location.pathname);
  }
  root.render(
    <React.StrictMode>
      {link ? (
        <EmailAction key={link.action + link.token} link={link} />
      ) : (
        <App />
      )}
    </React.StrictMode>,
  );
}
renderPage();
window.addEventListener('hashchange', renderPage);
