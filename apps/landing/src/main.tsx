import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App';
import './styles/index.css';

// Retire the preference used by the removed external signup integration.
try {
  localStorage.removeItem('blurbable-privacy-v1');
} catch {
  // The demo also works when browser storage is unavailable.
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
