import { policyLinks } from '../navigation';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <p>© 2025–2027 blurbable · a free beta</p>
      <nav aria-label="policies and support">
        <a href="/how-it-works">how it works</a>
        {policyLinks.map(({ page, label }) => (
          <a key={page} href={`/${page}`}>
            {label}
          </a>
        ))}
      </nav>
    </footer>
  );
}
