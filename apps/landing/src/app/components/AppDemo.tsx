import { useEffect, useState } from 'react'

const MOBILE_DEMO_QUERY = '(max-width: 767px), (max-width: 1024px) and (pointer: coarse)'

export function AppDemo() {
  const [mobile, setMobile] = useState(() => window.matchMedia(MOBILE_DEMO_QUERY).matches)
  const [version, setVersion] = useState(0)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const media = window.matchMedia(MOBILE_DEMO_QUERY)
    const update = () => { setMobile(media.matches); setLoaded(false) }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  // Do not mount or download the app on phones until someone chooses to try it.
  if (mobile) {
    return (
      <div className="demo-mobile">
        <a className="demo-open-button" href="/demo/index.html">try the demo <span aria-hidden="true">↗</span></a>
        <p>take a look around. no account needed.</p>
      </div>
    )
  }

  return (
    <section className="app-demo" aria-labelledby="demo-title">
      <div className="demo-caption">
        <h2 id="demo-title">a little look inside</h2>
        <span>interactive demo</span>
      </div>
      <div className="demo-device" data-loaded={loaded}>
        {!loaded && <p className="demo-loading" role="status">opening blurbable…</p>}
        <iframe
          key={version}
          className="demo-embed"
          src="/demo/index.html"
          title="try blurbable: friends, explore, and your journal"
          onLoad={() => setLoaded(true)}
        />
      </div>
      <p className="demo-note">sample people. your posts stay in this demo.</p>
      <div className="demo-actions">
        <a href="/demo/index.html" target="_blank" rel="noopener noreferrer">open demo <span aria-hidden="true">↗</span></a>
        <button type="button" onClick={() => { setLoaded(false); setVersion(value => value + 1) }}>start over</button>
      </div>
    </section>
  )
}
