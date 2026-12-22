// The embedded phone is part of the homepage. Only a standalone visit to
// the static demo should add another page view.
if (window.self === window.top && location.origin === 'https://www.blurbable.com') {
  window.va ||= (...args) => (window.vaq ||= []).push(args);
  window.va('beforeSend', (event) =>
    event.type === 'pageview' ? { ...event, url: location.origin + '/demo' } : null,
  );
  const script = document.createElement('script');
  script.src = '/_vercel/insights/script.js';
  script.dataset.disableAutoTrack = '1';
  window.va('pageview', { route: '/demo', path: '/demo' });
  document.head.append(script);
}
