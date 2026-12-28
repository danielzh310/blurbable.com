/** Mirror the standalone loading layout in apps/web/shell/document.html. */
export function DemoSkeleton() {
  return (
    <div className="loading-shell" aria-hidden="true">
      <div className="loading-header">blurbable</div>
      <div className="loading-content">
        <div className="loading-heading" />
        <div className="loading-blurbs">
          <span />
          <span />
          <span />
        </div>
        <div className="loading-reply" />
        {[0, 1, 2, 3].map((row) => (
          <div className="loading-row" key={row}>
            <span />
            <span />
          </div>
        ))}
      </div>
      <div className="loading-nav">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
