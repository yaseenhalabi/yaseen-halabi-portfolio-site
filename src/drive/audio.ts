import musicUrl from '../assets/ready-to-fly-from-50.m4a'
import type { Journey, Phase } from './journey'

// A combustion waveform supplies the firing pulses. Filtered noise supplies tires,
// wind, and exhaust, so their pitch and envelopes can follow the simulation clock.
export class DriveAudio {
  music = new Audio()
  context?: AudioContext
  private master?: GainNode
  private motor?: OscillatorNode
  private motorGain?: GainNode
  private wind?: GainNode
  private road?: GainNode
  private jet?: GainNode
  private filter?: BiquadFilterNode
  private noise?: AudioBuffer
  private pan?: StereoPannerNode
  private lastJoint = -1
  private nextEnvelope = 0
  private active = false
  private parked = false
  private lastPhase: Phase = 'parked'
  muted = true

  constructor() {
    this.music.preload = 'none'
    this.music.src = this.music.canPlayType('audio/mp4; codecs="mp4a.40.2"') ? musicUrl : '/drive/ready-to-fly-from-50.mp3'
    this.music.volume = 0.45
  }
  private build() {
    const ctx = new AudioContext()
    this.context = ctx
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.connect(ctx.destination)
    this.master = ctx.createGain()
    this.master.gain.value = 0.65
    this.master.connect(limiter)
    this.pan = ctx.createStereoPanner()
    this.pan.connect(this.master)
    const size = ctx.sampleRate * 2
    this.noise = ctx.createBuffer(1, size, ctx.sampleRate)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < size; i++) samples[i] = Math.random() * 2 - 1
    this.filter = ctx.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.filter.frequency.value = 1700
    this.filter.connect(this.pan)
    this.motor = ctx.createOscillator()
    this.motor.setPeriodicWave(
      ctx.createPeriodicWave(
        new Float32Array(10),
        new Float32Array([0, 1, 0.45, 0.28, 0.56, 0.17, 0.16, 0.06, 0.1, 0.04]),
      ),
    )
    this.motorGain = ctx.createGain()
    this.motorGain.gain.value = 0
    this.motor.connect(this.motorGain).connect(this.filter)
    this.motor.start()
    this.wind = this.noiseLayer('lowpass', 1900)
    this.road = this.noiseLayer('bandpass', 480)
    this.jet = this.noiseLayer('highpass', 1900)
  }
  private noiseLayer(type: BiquadFilterType, hz: number) {
    const ctx = this.context!
    const src = ctx.createBufferSource()
    src.buffer = this.noise!
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = hz
    const gain = ctx.createGain()
    gain.gain.value = 0
    src.connect(filter).connect(gain).connect(this.filter!)
    src.start()
    return gain
  }
  async prepare(enabled: boolean) {
    // Grant playback in the tap handler, then hold the soundtrack at its first sample.
    if (enabled && !this.context) this.build()
    if (enabled) void this.context?.resume().catch(() => {})
    this.music.muted = true
    await this.music.play().then(() => {
      if (!this.active) {
        this.music.pause()
        this.music.currentTime = 0
      }
    }).catch(() => {})
  }
  async start(enabled: boolean) {
    this.active = true
    await this.setMuted(!enabled)
    this.visibility(document.hidden)
  }
  async setMuted(muted: boolean) {
    this.muted = muted
    this.music.muted = !this.active || muted
    if (!muted && !this.context) this.build()
    if (this.context && !muted) void this.context.resume().catch(() => {})
    if (this.master) this.master.gain.value = muted ? 0 : 0.65
    // Keep the muted track on the same timeline for mid-drive opt-in.
    if (this.active && !document.hidden) await this.music.play().catch(() => {})
  }
  visibility(hidden: boolean) {
    if (!this.active) return
    if (hidden) {
      this.music.pause()
      void this.context?.suspend().catch(() => {})
    } else {
      void this.music.play().catch(() => {})
      if (!this.muted) void this.context?.resume().catch(() => {})
    }
  }
  private cue(from: number, to: number, seconds: number, volume: number, type: OscillatorType) {
    const ctx = this.context!
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(from, t)
    osc.frequency.exponentialRampToValueAtTime(to, t + seconds)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.04)
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds)
    osc.connect(gain).connect(this.pan!)
    osc.start()
    osc.stop(t + seconds)
    osc.onended = () => {
      osc.disconnect()
      gain.disconnect()
    }
  }
  update(j: Journey) {
    if (!this.context || !this.active) return
    const phase = j.phase
    const changed = phase !== this.lastPhase
    if (changed) {
      if (phase === 'race') this.cue(j.chapter ? 240 : 30, j.chapter ? 54 : 85, 0.45, 0.22, 'sawtooth')
      if (phase === 'sign') this.cue(330, 45, 0.7, 0.12, 'sine')
      if (phase === 'brake') {
        this.cue(1300, 330, 2.1, 0.16, 'sawtooth')
        this.cue(1720, 520, 2.05, 0.09, 'triangle')
      }
      if (phase === 'window') this.cue(330, 285, 1.15, 0.055, 'triangle')
      this.lastPhase = phase
    }
    const joint = Math.floor(j.distance / (j.chapter === 4 ? 11 : 15))
    if (phase === 'race' && joint !== this.lastJoint && (j.chapter === 1 || j.chapter === 4)) {
      this.cue(130, 48, 0.065, j.chapter === 4 ? 0.08 : 0.055, 'triangle')
    }
    this.lastJoint = joint
    const t = this.context.currentTime
    if (!changed && t < this.nextEnvelope) return
    this.nextEnvelope = t + 1 / 30
    const v = Math.min(1, j.speed / 210)
    const slow = phase === 'sign'
    const gear = phase === 'race' ? (j.time * (1.1 + j.chapter * 0.15)) % 1 : 0
    const target = (param: AudioParam, value: number) => param.setTargetAtTime(value, t, 0.07)
    target(this.motor!.frequency, slow ? 29 : 39 + 106 * v + 32 * gear)
    target(this.motorGain!.gain, slow ? 0.09 : 0.09 + 0.11 * v)
    target(this.filter!.frequency, slow ? 340 : 1900 + v * 4700)
    target(this.wind!.gain, 0.008 + v * 0.32)
    target(this.road!.gain, (0.02 + (j.chapter % 3) * 0.012 + v * 0.11) * Math.min(1, j.speed))
    target(this.jet!.gain, phase === 'race' ? v * j.chapter * 0.08 : 0)
    target(this.pan!.pan, slow ? -0.38 + 0.076 * j.time : 0)
    if (!this.parked && phase === 'window') {
      this.music.volume = 0.25
      this.parked = true
    }
  }
  close() {
    this.active = false
    this.music.pause()
    this.music.removeAttribute('src')
    this.music.load()
    void this.context?.close()
  }
}
