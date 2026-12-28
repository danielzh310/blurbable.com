import { AppDemo } from '../demo/AppDemo';
import { WaitlistLink } from '../signup/WaitlistLink';

export function HomePage() {
  return (
    <div className="home-layout">
      <div className="w-full">
        <div className="hero-grid">
          {/* Hero */}
          <div className="w-full min-w-0">
            <div className="hero-copy">
              <h1 className="hero-title reveal-first">
                <span>your thoughts,</span>
                <span>unfiltered</span>
              </h1>

              <p className="hero-description reveal-second">
                share short updates and plan events with friends.
              </p>
              <WaitlistLink />
            </div>
          </div>

          {/* Interactive app preview */}
          <div className="preview-stage w-full min-w-0 reveal-third">
            <div className="w-full">
              <AppDemo />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
