import { createRoot } from 'react-dom/client'
import Navigator from './Navigator.tsx'
import './App.css'

// Start downloading Three.js while React mounts the controls.
if (location.pathname === '/' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  void import('./drive/scene')
    .then(() => {
      // Leave bandwidth for the renderer and model first. Prime the lighting
      // during mesh decode so the first few frames gain their sky and reflections.
      for (const image of ['prairie-sky', 'light-global', 'light-0']) {
        const hint = document.createElement('link')
        hint.rel = 'preload'
        hint.as = 'image'
        hint.crossOrigin = 'anonymous'
        hint.fetchPriority = 'low'
        hint.href = '/drive/' + image + '.webp'
        document.head.append(hint)
      }
    })
    .catch(() => {})
}

createRoot(document.getElementById('root')!).render(<Navigator />)
