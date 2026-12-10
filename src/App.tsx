import { Volume2, VolumeX } from 'lucide-react'
import { profiles, stops, type PortfolioLink } from './drive/journey.ts'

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

export default function App() {
  return (
    <>
      <main className="drive is-parked phase-parked">
        <div className="drive-canvas" tabIndex={-1} aria-label="Animated road through Yaseen’s career" />
        <picture className="drive-poster">
          <source
            media="(prefers-reduced-motion: no-preference) and (max-aspect-ratio: 83/100)"
            type="image/avif"
            srcSet="/src/assets/parked-portrait.avif"
          />
          <source
            media="(prefers-reduced-motion: no-preference) and (max-aspect-ratio: 83/100)"
            srcSet="/drive/parked-portrait.webp"
          />
          <source
            media="(prefers-reduced-motion: no-preference)"
            type="image/avif"
            srcSet="/src/assets/parked-landscape.avif"
          />
          <source media="(prefers-reduced-motion: no-preference)" srcSet="/drive/parked-landscape.webp" />
          <img alt="" fetchPriority="high" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" />
        </picture>
        <header className="drive-heading">
          <h1>Yaseen Halabi</h1>
          <p>Product Engineer</p>
        </header>
        <video className="drive-film" aria-label="Picture Everyday" muted playsInline preload="none" hidden />
        <button className="drive-audio" aria-label="Mute sound" aria-pressed="true">
          <Volume2 />
          <VolumeX />
        </button>
        <nav className="drive-sign-links" hidden />
        <div className="drive-controls">
          <button className="drive-prompt" data-drive-action="">
            [Press Space]
          </button>
        </div>
        <div
          id="drive-loading"
          role="progressbar"
          aria-label="Loading drive"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          hidden
        />
        <div className="sr-only" role="status" />
        <div className="drive-bubble" aria-live="polite" hidden>
          <Contact />
        </div>
      </main>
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
    </>
  )
}
