import { DriveAudio } from './drive/audio'
import { syncFilm } from './drive/film'
import { Journey, stops } from './drive/journey'
import avatarUrl from './assets/driver-avatar.glb?url'
import asphaltUrl from './assets/road/asphalt.avif'
import meadowUrl from './assets/road/meadow.avif'
import shoulderUrl from './assets/road/shoulder.avif'
import auditoriumUrl from './assets/road/foellinger.avif'
import mobileFilmUrl from './assets/picture-everyday-mobile.mp4'

function startDrivePage() {
  const drive = document.querySelector<HTMLElement>('.drive')!
  const host = drive.querySelector<HTMLDivElement>('.drive-canvas')!
  const poster = drive.querySelector<HTMLElement>('.drive-poster')!
  const signLinks = drive.querySelector<HTMLElement>('.drive-sign-links')!
  const controls = drive.querySelector<HTMLElement>('.drive-controls')!
  const soundButton = drive.querySelector<HTMLButtonElement>('.drive-audio')!
  const video = drive.querySelector('video')!
  const progress = drive.querySelector<HTMLElement>('#drive-loading')!
  const status = drive.querySelector<HTMLElement>('[role=status]')!
  const bubble = drive.querySelector<HTMLElement>('.drive-bubble')!
  const pref = matchMedia('(prefers-reduced-motion: reduce)')
  const events = new AbortController()
  const { signal } = events
  const journey = new Journey(update)
  let sound: DriveAudio | undefined
  let disposeScene: (() => void) | undefined
  let ready = false
  let requested = false
  let muted = false

  function update() {
    const { phase, chapter } = journey
    drive.className = 'drive ' + (phase === 'parked' ? 'is-parked' : 'is-driving') + ' phase-' + phase
    video.hidden = phase === 'parked'
    controls.inert = phase !== 'parked' && phase !== 'sign'
    signLinks.hidden = phase !== 'sign'
    signLinks.replaceChildren()
    status.textContent = ''
    if (phase === 'sign') {
      const stop = stops[chapter]
      signLinks.setAttribute('aria-label', stop.title)
      // The static timeline contains the same accessible links as each road sign.
      const links = document.querySelectorAll('.drive-history li nav')[chapter]
      signLinks.append(...Array.from(links.children, (link) => link.cloneNode(true)))
      status.textContent = [stop.city, stop.title, stop.story].join('. ')
    }
    bubble.hidden = phase !== 'contact'
  }

  function reflectMute() {
    soundButton.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute sound')
    soundButton.setAttribute('aria-pressed', String(!muted))
  }

  function muteOnError() {
    muted = true
    reflectMute()
  }

  function startSound() {
    void sound?.start(!muted).catch(muteOnError)
  }

  function press() {
    if (journey.phase === 'parked') {
      if (requested) return
      requested = true
      // Unlock playback in the original user gesture, even on an early tap.
      sound = new DriveAudio()
      if (ready) startSound()
      else void sound.prepare(!muted).catch(muteOnError)
      video.muted = true
      video.src = matchMedia('(max-width: 600px) and (max-resolution: 2dppx)').matches
        ? mobileFilmUrl
        : '/drive/picture-everyday.mp4'
      video.playbackRate = 0.25
      void video
        .play()
        .then(() => {
          if (!ready) {
            video.pause()
            video.currentTime = 0
          }
        })
        .catch(() => {})
      host.focus({ preventScroll: true })
      if (!ready) {
        drive.classList.add('is-starting')
        progress.hidden = false
        return
      }
    }
    journey.press(performance.now())
  }

  drive.addEventListener(
    'click',
    (event) => {
      if (event.target instanceof Element && !event.target.closest('a, .drive-audio')) press()
    },
    { signal },
  )
  soundButton.addEventListener(
    'click',
    () => {
      muted = !muted
      reflectMute()
      void sound?.setMuted(muted).catch(muteOnError)
      host.focus({ preventScroll: true })
    },
    { signal },
  )
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.code !== 'Space' || event.altKey || event.ctrlKey || event.metaKey) return
      if (
        event.target instanceof Element &&
        event.target.closest('a,button') &&
        !event.target.closest('[data-drive-action], .drive-sign-links')
      )
        return
      event.preventDefault()
      if (!event.repeat) press()
    },
    { signal },
  )
  function visibility() {
    sound?.visibility(document.hidden)
    syncFilm(video, journey)
  }
  document.addEventListener('visibilitychange', visibility, { signal })
  video.addEventListener('loadedmetadata', () => syncFilm(video, journey), { signal })

  function fallback() {
    events.abort()
    document.documentElement.classList.remove('drive-enabled')
    disposeScene?.()
    sound?.close()
    if (video.hasAttribute('src')) {
      video.removeAttribute('src')
      video.load()
    }
  }
  pref.addEventListener(
    'change',
    (event) => {
      if (event.matches) fallback()
    },
    { signal },
  )

  function report(fraction: number) {
    progress.style.setProperty('--loaded', String(fraction))
    progress.setAttribute('aria-valuenow', String(Math.round(fraction * 100)))
  }

  // Discover the opening meshes and textures alongside the renderer bundle.
  const scene = import('./drive/scene')
  function preload(href: string, as: 'fetch' | 'image') {
    const link = document.createElement('link')
    link.rel = 'preload'
    link.as = as
    link.crossOrigin = 'anonymous'
    link.fetchPriority = as === 'fetch' ? 'high' : 'low'
    link.href = href
    document.head.append(link)
  }
  preload(avatarUrl, 'fetch')
  for (const name of ['asphalt-normal', 'elm', 'oak', 'prairie-sky', 'light-global', 'light-0']) {
    preload('/drive/' + name + '.webp', 'image')
  }
  // Use the image format the browser already selected for the parked view.
  const optimizedSurfaces: Record<string, string> = {
    '/drive/asphalt.webp': asphaltUrl,
    '/drive/meadow.webp': meadowUrl,
    '/drive/shoulder.webp': shoulderUrl,
    '/drive/foellinger.webp': auditoriumUrl,
  }
  const picture = poster.querySelector('img')!
  let surfaceUrls: Record<string, string> | undefined
  const textureUrl = (url: string) => surfaceUrls?.[url] ?? url
  function prepareSurfaces() {
    if (surfaceUrls || signal.aborted) return
    surfaceUrls = picture.currentSrc.includes('.avif') && picture.naturalWidth > 0 ? optimizedSurfaces : {}
    for (const url of Object.keys(optimizedSurfaces)) preload(textureUrl(url), 'image')
  }
  void picture.decode().then(prepareSurfaces, prepareSurfaces)
  void scene
    .then(async ({ mountDrive, loadCarBody, disposeMeshes }) => {
      if (signal.aborted) return
      const body = await loadCarBody((fraction) => report(0.15 + fraction * 0.45))
      if (signal.aborted) {
        disposeMeshes(body)
        return
      }
      prepareSurfaces()
      disposeScene = mountDrive(
        host,
        signLinks,
        body,
        textureUrl,
        journey,
        () => {
          sound?.update(journey)
          if (requested) syncFilm(video, journey)
        },
        fallback,
        (fraction) => {
          report(0.6 + fraction * 0.4)
          if (fraction === 1) {
            ready = true
            poster.remove()
            progress.hidden = true
            if (requested) {
              startSound()
              journey.press(performance.now())
            }
          }
        },
      )
    })
    .catch(fallback)
}

if (matchMedia('(prefers-reduced-motion: reduce)').matches || !window.WebGL2RenderingContext) {
  document.documentElement.classList.remove('drive-enabled')
} else if (document.documentElement.classList.contains('drive-enabled')) {
  startDrivePage()
}
