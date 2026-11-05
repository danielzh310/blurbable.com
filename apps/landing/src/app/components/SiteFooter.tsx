import { policyLinks } from '../navigation';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <p>blurbable · a free beta</p>
      <nav aria-label="policies and support">
        {policyLinks.map(({ page, label }) => (
          <a key={page} href={`#${page}`}>
            {label}
          </a>
        ))}
        {import.meta.env.DEV && (
          <a href="#checklist">launch checklist (local)</a>
        )}
      </nav>
    </footer>
  );
}
