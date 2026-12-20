// Newest-first list (reverse chronological: most recent at top)
const updates = [
  {
    date: 'july 2026',
    title: 'building in public',
    body: "we're currently in development, creating a space that prioritizes authentic human connection over metrics and engagement.",
  },
  {
    date: 'coming soon',
    title: 'early access launch',
    body: 'beta signup is on hold while we get things ready. try the demo in the meantime.',
  },
];

export function UpdatesPage() {
  return (
    <section className="text-page updates-page">
      <h1 className="page-title">updates</h1>

      {updates.map((u) => (
        <article key={u.title} className="update-entry">
          <p className="text-sm text-gray-500">{u.date}</p>
          <h2 className="update-title">{u.title}</h2>
          <p className="mt-2 text-gray-600 leading-relaxed">{u.body}</p>
        </article>
      ))}
    </section>
  );
}
