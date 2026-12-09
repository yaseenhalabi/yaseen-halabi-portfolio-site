import { Route, Switch } from 'wouter'
import App from './App.tsx'
import { lazy, Suspense } from 'react'
const Life = lazy(() => import('./Life'))
const Projects = lazy(() => import('./Projects'))
function Navigator() {
  return (
    <Suspense fallback={null}>
      <Switch>
        <Route path="/">
          <App />
        </Route>
        <Route path="/projects">
          <Projects />
        </Route>
        <Route path="/life">
          <Life />
        </Route>
      </Switch>
    </Suspense>
  )
}

export default Navigator
