/** Mirrors the phone layout while its document is actually loading. */
export function DemoSkeleton() {
  return (
    <div className="loading-shell" aria-hidden="true">
      <div className="loading-row">
        <span className="loading-avatar" />
        <span className="loading-bar" />
      </div>
      <div className="loading-deck">
        <div className="loading-edge" />
        <div className="loading-bubble">
          <span className="loading-bar" />
          <span className="loading-bar" />
          <span className="loading-bar" />
          <span className="loading-bar" />
        </div>
        <span className="loading-bar loading-meta" />
        <div className="loading-edge" />
      </div>
      <div className="loading-tabs">
        <span className="loading-bar" />
        <span className="loading-bar" />
        <span className="loading-bar" />
      </div>
    </div>
  );
}
