import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, CornerDownLeft } from 'lucide-react'
import { Journey, stops } from './drive/journey'
import { DriveAudio } from './drive/audio'
import './App.css'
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
    video = useRef<HTMLVideoElement>(null),
    prompt = useRef<HTMLDialogElement>(null)
  const audio = useRef<DriveAudio | null>(null),
    startButton = useRef<HTMLButtonElement>(null)
  const [, refresh] = useState(0),
    [j] = useState(() => new Journey(() => refresh((n) => n + 1)))
  const [ready, setReady] = useState(false),
    [muted, setMuted] = useState(true)
  const [fallback, setFallback] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const phase = j.phase,
    started = phase !== 'parked' && phase !== 'sound'
  useEffect(() => {
    const pref = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => {
      if (pref.matches) setFallback(true)
    }
    pref.addEventListener('change', change)
    return () => pref.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    if (fallback || !host.current) return
    let active = true,
      dispose: (() => void) | undefined
    const sound = new DriveAudio()
    audio.current = sound
    const fail = () => {
      if (active) setFallback(true)
    }
    void import('./drive/scene')
      .then(({ mountDrive }) => {
        if (!active || !host.current) return
        dispose = mountDrive(
          host.current,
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
        setReady(true)
      })
      .catch(fail)
    function visibility() {
      sound.visibility(document.hidden)
      if (j.phase === 'parked' || j.phase === 'sound') return
      if (document.hidden) video.current?.pause()
      else void video.current?.play().catch(() => {})
    }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      active = false
      dispose?.()
      sound.close()
      audio.current = null
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [j, fallback])
  useEffect(() => {
    if (!ready || fallback) return
    function key(e: KeyboardEvent) {
      if (e.code !== 'Space' || e.altKey || e.ctrlKey || e.metaKey || j.phase === 'sound') return
      // Preserve native activation of secondary controls when they have focus.
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('a,button') &&
        !e.target.closest('[data-drive-action]')
      )
        return
      e.preventDefault()
      if (!e.repeat) j.press()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [j, ready, fallback])
  useEffect(() => {
    if (phase === 'sound') prompt.current?.showModal()
    else if (prompt.current?.open) prompt.current.close()
  }, [phase])
  function start(enabled: boolean) {
    if (j.phase !== 'sound') return
    setMuted(!enabled)
    void audio.current?.start(enabled).catch(() => setMuted(true))
    if (video.current) {
      video.current.playbackRate = 0.25
      void video.current.play().catch(() => {})
    }
    j.start()
    host.current?.focus({ preventScroll: true })
  }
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
        preload="metadata"
        hidden={!started}
      />
      {started && (
        <button
          className="drive-audio"
          aria-label={muted ? 'Turn sound on' : 'Mute sound'}
          aria-pressed={!muted}
          onClick={() => {
            void audio.current?.setMuted(!muted).catch(() => setMuted(true))
            setMuted(!muted)
            host.current?.focus({ preventScroll: true })
          }}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
      )}
      {phase === 'parked' && (
        <div className="drive-controls">
          <button
            className="drive-key"
            ref={startButton}
            data-drive-action
            disabled={!ready}
            onClick={() => j.press()}
          >
            {ready ? 'Press Space' : 'Loading drive…'}
            <span className="key-groove" aria-hidden="true" />
          </button>
        </div>
      )}
      {phase === 'sign' && (
        <>
          <div className="sr-only" role="status">
            {stops[j.chapter].city}. {stops[j.chapter].title}. {stops[j.chapter].story}
          </div>
          <div className="drive-controls">
            <button className="drive-key boost" data-drive-action onClick={() => j.press()}>
              Space to boost
              <span className="key-groove" aria-hidden="true" />
            </button>
          </div>
        </>
      )}
      {phase === 'contact' && (
        <div className="drive-bubble" role="status">
          Contact me at <a href="mailto:yaseenhalabi@gmail.com">yaseenhalabi@gmail.com</a>.
        </div>
      )}
      <dialog
        ref={prompt}
        className="drive-dialog"
        aria-labelledby="sound-title"
        onCancel={(e) => {
          e.preventDefault()
          j.enter('parked')
          requestAnimationFrame(() => startButton.current?.focus())
        }}
      >
        <Volume2 aria-hidden="true" />
        <h2 id="sound-title">Drive with sound?</h2>
        <p>Hear the engine and the soundtrack.</p>
        <button className="sound-primary" onClick={() => start(true)} autoFocus>
          Turn on audio <CornerDownLeft size={18} />
        </button>
        <button className="sound-secondary" onClick={() => start(false)}>
          Drive muted
        </button>
      </dialog>
    </main>
  )
}
export default App
