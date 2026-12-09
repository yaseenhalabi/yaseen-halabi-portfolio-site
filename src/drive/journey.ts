export type PortfolioLink = { label: string; href: string }

export const profiles: PortfolioLink[] = [
  { label: 'GitHub', href: 'https://github.com/yaseenhalabi' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/yaseenhalabi/' },
  { label: 'X', href: 'https://x.com/yazinhal' },
]

export const stops = [
  {
    city: 'Champaign',
    title: 'University of Illinois',
    links: [{ label: 'illinois.edu', href: 'https://illinois.edu/' }],
    story: 'I came to Champaign, Illinois, to study computer science at UIUC.',
  },
  {
    city: 'Chicago',
    title: 'Pathlit',
    links: [{ label: 'pathlit.com', href: 'https://pathlit.com/' }],
    story: 'Freshman year, I joined Pathlit in Chicago as one of its founding engineers.',
  },
  {
    city: 'London',
    title: 'Zymbly',
    links: [{ label: 'zymbly.com', href: 'https://zymbly.com/' }],
    story:
      'I moved to London as Zymbly’s sole founding engineer. I helped land our first contracts and our first customer. Zymbly got into YC after I left.',
  },
  {
    city: 'Champaign',
    title: 'Delay & EventsAtUIUC',
    links: [
      { label: 'trydelay.app', href: 'https://trydelay.app/' },
      { label: 'eventsatuiuc.com', href: 'https://eventsatuiuc.com/' },
    ],
    story:
      'Back in Champaign, I built Delay. It reached 12,000 downloads and 400 paying subscribers. I also built EventsAtUIUC, which reached 10,000 page views.',
  },
  {
    city: 'San Francisco',
    title: 'Arcade',
    links: [{ label: 'arcade.software', href: 'https://arcade.software/' }],
    story: 'I moved to San Francisco to become Arcade’s first intern and a Kleiner Perkins Fellow.',
  },
]
const driveSeconds = 3.5
export const marks = [36, 95, 189, 338, 560, 890]
export const brakeSeconds = 2.1
export const windowSeconds = 3.6
const brakingSpeed = 155
const brakingDistance = (brakingSpeed * brakeSeconds) / 4
export const stoppedDistance = marks[marks.length - 1] + brakingDistance
export const lenses = [52, 60, 70, 80, 90, 100]
export type Phase = 'parked' | 'race' | 'sign' | 'brake' | 'window' | 'contact'
export class Journey {
  phase: Phase = 'parked'
  chapter = 0
  time = 0
  distance = 0
  speed = 0
  origin = 0
  lastInputTime = -Infinity
  onChange: () => void
  constructor(onChange: () => void) {
    this.onChange = onChange
  }
  enter(phase: Phase) {
    this.phase = phase
    this.time = 0
    this.origin = this.distance
    this.onChange()
  }
  press(inputTime?: number) {
    if (this.phase !== 'parked' && this.phase !== 'sign') return
    if (inputTime !== undefined) this.lastInputTime = inputTime
    if (this.phase === 'parked') this.enter('race')
    else {
      this.chapter++
      this.enter('race')
    }
  }
  tick(dt: number) {
    this.time += dt
    if (this.phase === 'race') {
      const t = Math.min(1, this.time / driveSeconds)
      const span = marks[this.chapter] - this.origin
      this.distance = this.origin + span * (0.28 * t + 0.72 * t * t)
      this.speed = (span * (0.28 + 1.44 * t)) / driveSeconds
      if (t === 1) this.enter(this.chapter === stops.length ? 'brake' : 'sign')
    } else if (this.phase === 'sign') {
      this.speed = 0.38
      this.distance = this.origin + this.speed * Math.min(this.time, 10)
      if (this.time >= 10) this.press()
    } else if (this.phase === 'brake') {
      const t = Math.min(this.time / brakeSeconds, 1)
      this.speed = brakingSpeed * (1 - t) ** 3
      this.distance = this.origin + brakingDistance * (1 - (1 - t) ** 4)
      if (t === 1) this.enter('window')
    } else if (this.phase === 'window' && this.time >= windowSeconds) this.enter('contact')
  }
}
