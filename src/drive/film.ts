import { brakeSeconds, marks, stoppedDistance, windowSeconds, type Journey } from './journey'

const frameSeconds = 1 / 15 // Picture Everyday is encoded at 15 fps.
const openingBoost = 0.25
const londonChapter = 2
const londonLead = 6 * frameSeconds // Land on the evening street portrait.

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
  const secondsPerUnit = (lastFrameTime - closingSeconds * closingRate) / stoppedDistance
  let target = journey.distance * secondsPerUnit
  let rate = journey.speed * secondsPerUnit
  if (journey.distance < marks[0]) {
    target *= 1 + openingBoost
    rate *= 1 + openingBoost
  } else if (journey.distance < marks[2]) {
    // Ease the opening boost back to zero by London.
    const taper = (marks[0] * openingBoost) / (marks[2] - marks[0])
    target += (marks[2] - journey.distance) * taper * secondsPerUnit
    rate *= 1 - taper
  }
  if (journey.phase === 'race') {
    // Blend between the cues from the actual departure point, even if Space cut a sign short.
    const from = journey.chapter === londonChapter + 1 ? londonLead : 0
    const to = journey.chapter === londonChapter ? londonLead : 0
    const leadPerUnit = (to - from) / (marks[journey.chapter] - journey.origin)
    target += from + (journey.distance - journey.origin) * leadPerUnit
    rate += journey.speed * leadPerUnit
  } else if (journey.phase === 'sign' && journey.chapter === londonChapter) {
    target += londonLead
  }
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
