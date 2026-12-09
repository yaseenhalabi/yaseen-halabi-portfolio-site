import { brakeSeconds, marks, stoppedDistance, windowSeconds, type Journey } from './journey'

const frameSeconds = 1 / 15 // Picture Everyday is encoded at 15 fps.
const openingBoost = 0.25

export function syncFilm(video: HTMLVideoElement, journey: Journey) {
  if (document.hidden || journey.phase === 'parked') {
    if (!video.paused) video.pause()
    return
  }
  const duration = video.duration
  if (!Number.isFinite(duration) || duration <= 0) return
  if (journey.phase === 'contact') {
    video.pause()
    if (video.currentTime < duration) video.currentTime = duration
    return
  }

  // Distance also advances during a sign. Skipping it changes the pace of the
  // next leg without skipping any of the film. Reserve a tail for the window shot.
  const lastFrameTime = Math.max(0, duration - frameSeconds)
  const closingSeconds = brakeSeconds + windowSeconds
  const closingRate = Math.min(0.5, (lastFrameTime * 0.1) / closingSeconds)
  // Give the drive to the first sign a larger share of the film. Normalize by
  // the same extra distance so the last portrait still lands on the window shot.
  const secondsPerUnit =
    (lastFrameTime - closingSeconds * closingRate) / (stoppedDistance + marks[0] * openingBoost)
  const openingDistance = Math.min(journey.distance, marks[0])
  let target = (journey.distance + openingDistance * openingBoost) * secondsPerUnit
  let rate = journey.speed * secondsPerUnit * (journey.distance < marks[0] ? 1 + openingBoost : 1)
  if (journey.phase === 'brake' || journey.phase === 'window') {
    target += closingRate * (journey.time + (journey.phase === 'window' ? brakeSeconds : 0))
    rate += closingRate
  }

  if (journey.phase === 'sign' || rate < 0.25) {
    // Step only when a new portrait is due, below browsers' native playback range.
    if (!video.paused) video.pause()
    const frame = Math.floor(target / frameSeconds)
    if (!video.seeking && Math.floor(video.currentTime / frameSeconds) < frame) {
      video.currentTime = (frame + 0.5) * frameSeconds
    }
    return
  }

  // Let the decoder run normally at driving speed. Seek only after a stall or
  // late load, and absorb small differences between the media and animation clocks.
  const drift = target - video.currentTime
  if (drift > Math.max(0.4, rate * 0.2)) {
    if (!video.seeking) video.currentTime = target
  } else {
    rate += drift
  }
  rate = Math.max(0.25, Math.min(16, rate))
  if (Math.abs(rate - video.playbackRate) > 0.025) video.playbackRate = rate
  if (video.paused && !video.ended) void video.play().catch(() => {})
}
