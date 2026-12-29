import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MessageCircleMore, MessagesSquare } from 'lucide-react';
import { DemoSkeleton } from './DemoSkeleton';
import { WaitlistLink } from '../signup/WaitlistLink';

const MOBILE_DEMO_QUERY =
  '(max-width: 767px), (max-width: 1024px) and (pointer: coarse)';

const useBrowserLayout = import.meta.env.SSR ? useEffect : useLayoutEffect;

// Update the existing document so posts, drafts and navigation survive.
function syncDevice(
  frame: HTMLIFrameElement | null,
  device: 'iphone' | 'android',
) {
  const root = frame?.contentDocument?.documentElement;
  if (!root) return;
  root.dataset.device = device;
  frame?.contentWindow?.dispatchEvent(new Event('resize'));
}

export function AppDemo() {
  const demoUrl = '/demo';
  const [device, setDevice] = useState<'iphone' | 'android'>('iphone');
  const frameRef = useRef<HTMLIFrameElement>(null);
  const previewRef = useRef<HTMLElement>(null);
  const [mobile, setMobile] = useState(
    () => import.meta.env.SSR || window.matchMedia(MOBILE_DEMO_QUERY).matches,
  );
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  useBrowserLayout(() => {
    const preview = previewRef.current;
    if (!preview || mobile) return;
    const shell = preview.closest('.site-shell');
    const header = shell?.querySelector('.header-shell');
    const footer = shell?.querySelector('.site-footer');
    const controls = preview.querySelector('.demo-controls');
    const hero = preview.closest<HTMLElement>('.hero-grid');
    const fit = () => {
      if (!hero?.clientWidth) return;
      const chrome = [header, footer, controls].reduce(
        (sum, element) => sum + (element?.getBoundingClientRect().height || 0),
        0,
      );
      // Scale the whole mockup; the app keeps a readable, fixed phone viewport.
      const layout = hero ? getComputedStyle(hero) : null;
      const copyWidth =
        parseFloat(layout?.getPropertyValue('--hero-copy-width') || '') || 340;
      const gap =
        parseFloat(layout?.getPropertyValue('--hero-gap') || '') || 32;
      const scale = Math.min(
        1,
        Math.max(200, (hero?.clientWidth || 796) - copyWidth - gap) / 424,
        Math.max(260, window.innerHeight - chrome - 40) / 896,
      );
      preview.style.setProperty('--preview-scale', String(scale));
      hero?.style.setProperty('--preview-width', `${424 * scale}px`);
    };
    const observer = new ResizeObserver(fit);
    [preview, header, footer, controls].forEach(
      (element) => element && observer.observe(element),
    );
    window.addEventListener('resize', fit);
    fit();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [mobile]);
  useEffect(() => {
    syncDevice(frameRef.current, device);
  }, [device]);
  useEffect(() => {
    if (mobile || loaded || failed) return;
    const timeout = window.setTimeout(() => setFailed(true), 15000);
    return () => window.clearTimeout(timeout);
  }, [mobile, loaded, failed, version]);
  function reset() {
    setLoaded(false);
    setFailed(false);
    setVersion((value) => value + 1);
  }
  useEffect(() => {
    window.addEventListener('blurbable-reset-demo', reset);
    return () => window.removeEventListener('blurbable-reset-demo', reset);
  }, []);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_DEMO_QUERY);
    const update = () => {
      setMobile(media.matches);
    };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  // Do not mount or download the app on phones until someone chooses to try it.
  return (
    <>
      {mobile && (
        <div className="demo-mobile">
          <dl className="demo-highlights">
            <div>
              <dt>
                <MessageCircleMore aria-hidden="true" />
                blurbs
              </dt>
              <dd>
                share a thought with friends. it stays in explore for 24 hours.
              </dd>
            </div>
            <div>
              <dt>
                <MessagesSquare aria-hidden="true" />
                chats
              </dt>
              <dd>
                message a friend or the whole group. start a side chat for an
                event.
              </dd>
            </div>
          </dl>
          <a className="primary-button demo-open-button" href={demoUrl}>
            try the demo
          </a>
          <WaitlistLink mobile />
        </div>
      )}
      {(!mobile || loaded) && (
        <section
          hidden={mobile}
          ref={previewRef}
          className="app-demo"
          aria-labelledby="demo-title"
        >
          <h2 id="demo-title" className="sr-only">
            a little look inside
          </h2>
          <div className="demo-preview-space">
            <div
              className="demo-device device-frame"
              data-device={device}
              data-loaded={loaded}
              aria-busy={!loaded && !failed}
            >
              <div className="demo-screen device-screen">
                {!failed && (
                  <div className="demo-loading-overlay" aria-hidden="true">
                    <DemoSkeleton />
                  </div>
                )}
                {!loaded && !failed && (
                  <span className="sr-only" role="status">
                    opening blurbable…
                  </span>
                )}
                {failed && (
                  <div className="demo-load-error" role="status">
                    <p>the demo couldn’t open.</p>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={reset}
                    >
                      try again
                    </button>
                    <a href={demoUrl} className="text-link">
                      try opening it directly
                    </a>
                  </div>
                )}
                <iframe
                  ref={frameRef}
                  key={version}
                  className="demo-embed"
                  src={demoUrl}
                  title="try blurbable: chats, explore, and your journal"
                  tabIndex={loaded ? 0 : -1}
                  aria-hidden={!loaded}
                  onLoad={(event) => {
                    syncDevice(event.currentTarget, device);
                    const ready =
                      event.currentTarget.contentDocument?.documentElement
                        ?.dataset.demoState === 'ready';
                    setLoaded(ready);
                    setFailed(!ready);
                  }}
                  onError={() => setFailed(true)}
                />
              </div>
            </div>
          </div>
          <div className="demo-controls">
            <div
              className="device-switch"
              role="group"
              aria-label="preview device"
            >
              {(['iphone', 'android'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={device === option}
                  onClick={() => setDevice(option)}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
