/** Mirrors the phone layout while its document is actually loading. */
export function DemoSkeleton() {
  return (
    <div className="loading-shell" aria-hidden="true">
      <div className="loading-row">
        <span className="loading-avatar" />
        <span className="loading-bar" />
      </div>
      <div className="loading-chats">
        {[0, 1, 2].map((row) => (
          <div className="loading-row" key={row}>
            <span className="loading-avatar" />
            <span className="loading-bar" />
          </div>
        ))}
      </div>
      <div className="loading-tabs">
        <span className="loading-bar" />
        <span className="loading-bar" />
        <span className="loading-bar" />
      </div>
    </div>
  );
}
