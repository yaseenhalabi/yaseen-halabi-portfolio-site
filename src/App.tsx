import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { Journey, profiles, stops, type PortfolioLink } from './drive/journey'
import { DriveAudio } from './drive/audio'
import { syncFilm } from './drive/film'
import './drive.css'

// A browser may suspend media preloading until a gesture, especially on mobile.
// Wait for playable data, or let the drive start if the browser declines the preload.
function waitForMedia(media: HTMLMediaElement, signal: AbortSignal) {
  if (
    media.readyState >= media.HAVE_FUTURE_DATA ||
    media.error ||
    media.networkState === media.NETWORK_IDLE
  ) {
    return Promise.resolve()
  }
  return new Promise<void>((resolve) => {
    const done = () => {
      for (const event of ['canplay', 'suspend', 'error']) media.removeEventListener(event, done)
      signal.removeEventListener('abort', done)
      resolve()
    }
    for (const event of ['canplay', 'suspend', 'error']) media.addEventListener(event, done)
    signal.addEventListener('abort', done, { once: true })
  })
}

function ExternalLinks({ links }: { links: PortfolioLink[] }) {
  return links.map(({ label, href }) => (
    <a key={href} href={href} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  ))
}

function Contact() {
  return (
    <>
      <p>
        Contact me at <a href="mailto:yaseenhalabi@gmail.com">yaseenhalabi@gmail.com</a>.
      </p>
      <nav className="drive-link-row" aria-label="Personal profiles">
        <ExternalLinks links={profiles} />
      </nav>
    </>
  )
}

function Timeline() {
  return (
    <main className="drive-history">
      <h1>Yaseen Halabi</h1>
      <p>Product Engineer</p>
      <ol>
        {stops.map((s) => (
          <li key={s.title}>
            <small>{s.city}</small>
            <h2>{s.title}</h2>
            <p>{s.story}</p>
            <nav className="drive-link-row" aria-label={s.title}>
              <ExternalLinks links={s.links} />
            </nav>
          </li>
        ))}
      </ol>
      <Contact />
    </main>
  )
}

function App() {
  const host = useRef<HTMLDivElement>(null),
    signLinks = useRef<HTMLElement>(null),
    video = useRef<HTMLVideoElement>(null)
  const audio = useRef<DriveAudio | null>(null)
  const [, refresh] = useState(0),
    [j] = useState(() => new Journey(() => refresh((n) => n + 1)))
  const [loading, setLoading] = useState<number | null>(8)
  const [muted, setMuted] = useState(false)
  const [fallback, setFallback] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const phase = j.phase,
    started = phase !== 'parked'
  useEffect(() => {
    const pref = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => {
      if (pref.matches) setFallback(true)
    }
    pref.addEventListener('change', change)
    return () => pref.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    if (fallback || !host.current || !video.current) {
      document.documentElement.classList.remove('drive-cover')
      return
    }
    document.documentElement.classList.add('drive-cover')
    let active = true,
      dismiss = 0
    const sound = (audio.current ??= new DriveAudio())
    const controller = new AbortController()
    let graphics = 8,
      prepared = 0
    const progress = (value = graphics) => {
      if (!active) return
      graphics = Math.max(graphics, value)
      const total = Math.round(graphics + prepared * 6)
      setLoading(total)
      if (total === 100) {
        // Allow the completed bar to fade into the rendered frame.
        dismiss = window.setTimeout(() => {
          document.documentElement.classList.remove('drive-cover')
          setLoading(null)
        }, 240)
      }
    }
    for (const task of [
      document.fonts.load('1em "Drive Serif"').catch(() => {}),
      waitForMedia(video.current, controller.signal),
      waitForMedia(sound.music, controller.signal),
    ]) {
      void task.then(() => {
        prepared++
        progress()
      })
    }
    let dispose: (() => void) | undefined
    const fail = () => {
      if (active) setFallback(true)
    }
    void import('./drive/scene')
      .then(async ({ mountDrive, loadCarBody, disposeMeshes }) => {
        if (!active || !host.current || !signLinks.current) return
        progress(20)
        const body = await loadCarBody((fraction) => progress(20 + 28 * fraction))
        if (!active || !host.current || !signLinks.current) {
          disposeMeshes(body)
          return
        }
        dispose = mountDrive(
          host.current,
          signLinks.current,
          body,
          j,
          () => {
            sound.update(j)
            if (video.current) syncFilm(video.current, j)
          },
          fail,
          (fraction) => progress(48 + 34 * fraction),
        )
      })
      .catch(fail)
    function visibility() {
      sound.visibility(document.hidden)
      if (video.current) syncFilm(video.current, j)
    }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      document.documentElement.classList.remove('drive-cover')
      active = false
      controller.abort()
      clearTimeout(dismiss)
      dispose?.()
      sound.close()
      audio.current = null
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [j, fallback])
  const drive = useCallback(() => {
    if (loading !== null) return
    if (j.phase === 'parked') {
      const sound = (audio.current ??= new DriveAudio())
      void sound.start(!muted).catch(() => setMuted(true))
      if (video.current) {
        video.current.playbackRate = 0.25
        void video.current.play().catch(() => {})
      }
      host.current?.focus({ preventScroll: true })
    }
    j.press(performance.now())
  }, [j, muted, loading])
  useEffect(() => {
    if (fallback || loading !== null) return
    function key(e: KeyboardEvent) {
      if (e.code !== 'Space' || e.altKey || e.ctrlKey || e.metaKey) return
      // Preserve native activation of secondary controls when they have focus.
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('a,button') &&
        !e.target.closest('[data-drive-action], .drive-sign-links')
      )
        return
      e.preventDefault()
      if (!e.repeat) drive()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [drive, fallback, loading])
  if (fallback) return <Timeline />
  return (
    <>
      {loading !== null && (
        <div
          id="drive-loading"
          role="progressbar"
          aria-label="Loading drive"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={loading}
          data-ready={loading === 100 ? '' : undefined}
          style={{ '--loaded': loading / 100 } as CSSProperties}
        />
      )}
      <main
        inert={loading !== null}
        className={'drive ' + (started ? 'is-driving' : 'is-parked') + ' phase-' + phase}
        onClick={(event) => {
          if (event.target instanceof Element && !event.target.closest('a, button')) drive()
        }}
      >
        <div
          className="drive-canvas"
          ref={host}
          tabIndex={-1}
          aria-label="Animated road through Yaseen’s career"
        />
        <header className="drive-heading">
          <h1>Yaseen Halabi</h1>
          <p>Product Engineer</p>
        </header>
        <video
          className="drive-film"
          ref={video}
          src="/drive/picture-everyday.mp4"
          aria-label="Picture Everyday"
          muted
          playsInline
          onLoadedMetadata={(e) => syncFilm(e.currentTarget, j)}
          preload="auto"
          hidden={!started}
        />
        <button
          className="drive-audio"
          aria-label={muted ? 'Turn sound on' : 'Mute sound'}
          aria-pressed={!muted}
          onClick={() => {
            if (started) void audio.current?.setMuted(!muted).catch(() => setMuted(true))
            setMuted(!muted)
            host.current?.focus({ preventScroll: true })
          }}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
        <nav
          className="drive-sign-links"
          ref={signLinks}
          hidden={phase !== 'sign'}
          aria-label={stops[j.chapter]?.title}
        >
          {phase === 'sign' && <ExternalLinks links={stops[j.chapter].links} />}
        </nav>
        <div className="drive-controls" inert={phase !== 'parked' && phase !== 'sign'}>
          <button className="drive-prompt" data-drive-action disabled={loading !== null} onClick={drive}>
            [Press Space]
          </button>
        </div>
        {phase === 'sign' && (
          <div className="sr-only" role="status">
            {stops[j.chapter].city}. {stops[j.chapter].title}. {stops[j.chapter].story}
          </div>
        )}
        {phase === 'contact' && (
          <div className="drive-bubble" aria-live="polite">
            <Contact />
          </div>
        )}
      </main>
    </>
  )
}
export default App
