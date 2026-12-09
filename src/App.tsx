import { useCallback, useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { Journey, stops } from './drive/journey'
import { DriveAudio } from './drive/audio'
import './drive.css'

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
          </li>
        ))}
      </ol>
      <p>
        Contact me at <a href="mailto:yaseenhalabi@gmail.com">yaseenhalabi@gmail.com</a>.
      </p>
    </main>
  )
}

function App() {
  const host = useRef<HTMLDivElement>(null),
    video = useRef<HTMLVideoElement>(null)
  const audio = useRef<DriveAudio | null>(null)
  const [, refresh] = useState(0),
    [j] = useState(() => new Journey(() => refresh((n) => n + 1)))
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
    if (fallback || !host.current) {
      document.documentElement.classList.remove('drive-cover')
      return
    }
    document.documentElement.classList.add('drive-cover')
    let active = true,
      dispose: (() => void) | undefined
    const sound = (audio.current ??= new DriveAudio())
    const fail = () => {
      if (active) setFallback(true)
    }
    void import('./drive/scene')
      .then(async ({ mountDrive, loadCarBody, disposeMeshes }) => {
        if (!active || !host.current) return
        const body = await loadCarBody()
        if (!active || !host.current) {
          disposeMeshes(body)
          return
        }
        dispose = mountDrive(
          host.current,
          body,
          j,
          () => {
            sound.update(j)
            if (video.current) {
              const rate = Math.min(4, 0.25 + j.speed / 48)
              if (Math.abs(video.current.playbackRate - rate) > 0.025) video.current.playbackRate = rate
            }
          },
          fail,
        )
        document.documentElement.classList.remove('drive-cover')
      })
      .catch(fail)
    function visibility() {
      sound.visibility(document.hidden)
      if (j.phase === 'parked') return
      if (document.hidden) video.current?.pause()
      else void video.current?.play().catch(() => {})
    }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      document.documentElement.classList.remove('drive-cover')
      active = false
      dispose?.()
      sound.close()
      audio.current = null
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [j, fallback])
  const drive = useCallback(() => {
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
  }, [j, muted])
  useEffect(() => {
    if (fallback) return
    function key(e: KeyboardEvent) {
      if (document.getElementById('drive-loading')) return
      if (e.code !== 'Space' || e.altKey || e.ctrlKey || e.metaKey) return
      // Preserve native activation of secondary controls when they have focus.
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('a,button') &&
        !e.target.closest('[data-drive-action]')
      )
        return
      e.preventDefault()
      if (!e.repeat) drive()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [drive, fallback])
  if (fallback) return <Timeline />
  return (
    <main className={'drive ' + (started ? 'is-driving' : 'is-parked') + ' phase-' + phase}>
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
        loop
        preload="none"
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
      <div className="drive-controls" inert={phase !== 'parked' && phase !== 'sign'}>
        <button className="drive-prompt" data-drive-action onClick={drive}>
          [Press Space]
        </button>
      </div>
      {phase === 'sign' && (
        <div className="sr-only" role="status">
          {stops[j.chapter].city}. {stops[j.chapter].title}. {stops[j.chapter].story}
        </div>
      )}
      {phase === 'contact' && (
        <div className="drive-bubble" role="status">
          Contact me at <a href="mailto:yaseenhalabi@gmail.com">yaseenhalabi@gmail.com</a>.
        </div>
      )}
    </main>
  )
}
export default App
