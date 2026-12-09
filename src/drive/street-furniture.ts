import * as T from 'three'
import { canvasMap, solid } from './geometry'
import type { District } from './district'

const wheel = new T.TorusGeometry(0.325, 0.032, 6, 18)
const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 12)
const canopy = new T.ConeGeometry(0.5, 1, 8)
const plane = new T.PlaneGeometry(1, 1)

export function createStreetFurniture() {
  const steel = solid(0x344953, 0.54, 0.35),
    cream = solid(0xe5d8b9),
    wood = solid(0xac7145)
  const red = solid(0xb52f29),
    green = solid(0x285a4e),
    rubber = solid(0x293034),
    brass = solid(0xc69c54)
  const glass = solid(0x476879, 0.31, 0.3)
  const labels = new Map<string, T.MeshBasicMaterial>()
  function plaque(
    d: District,
    x: number,
    y: number,
    z: number,
    side: number,
    w: number,
    h: number,
    title: string,
    color: string,
  ) {
    let m = labels.get(title)
    if (!m) {
      const map = canvasMap(384, 96, (c) => {
        c.fillStyle = color
        c.fillRect(0, 0, 384, 96)
        c.fillStyle = '#fff4da'
        c.fillRect(12, 75, 360, 3)
        c.font = 'bold 39px sans-serif'
        c.textAlign = 'center'
        c.fillText(title, 192, 59, 355)
      })
      m = new T.MeshBasicMaterial({ map })
      labels.set(title, m)
    }
    d.put(plane, m, x, y, z, w, h, 1, (-side * Math.PI) / 2)
  }
  function bench(d: District, x: number, y: number, z: number, side: number) {
    for (const dz of [-0.69, 0.69]) {
      d.block(steel, x, y + 0.215, z + dz, 0.51, 0.43, 0.092)
      d.block(steel, x + side * 0.21, y + 0.59, z + dz, 0.075, 0.54, 0.075)
    }
    for (let k = 0; k < 4; k++) d.block(wood, x + (k - 1.5) * 0.112, y + 0.455, z, 0.098, 0.08, 1.94)
    for (const dy of [0.62, 0.77]) d.block(wood, x + side * 0.24, y + dy, z, 0.08, 0.12, 1.93)
  }
  function bike(d: District, x: number, y: number, z: number, paint: T.Material) {
    for (const dz of [-0.51, 0.51]) {
      d.put(wheel, rubber, x, y + 0.356, z + dz, 1, 1, 1, Math.PI / 2)
      d.beam(steel, [x, y + 0.356, z + dz - 0.3], [x, y + 0.356, z + dz + 0.3], 0.018)
      d.beam(steel, [x, y + 0.052, z + dz], [x, y + 0.66, z + dz], 0.018)
    }
    const rear = [x, y + 0.356, z - 0.51],
      hub = [x, y + 0.34, z],
      seat = [x, y + 0.77, z - 0.15],
      front = [x, y + 0.356, z + 0.51],
      bars = [x, y + 0.83, z + 0.34]
    for (const [a, b] of [
      [rear, hub],
      [hub, seat],
      [seat, rear],
      [seat, bars],
      [bars, hub],
      [bars, front],
    ])
      d.beam(paint, a, b, 0.045)
    d.block(rubber, x, y + 0.81, z - 0.16, 0.13, 0.055, 0.23)
    d.block(steel, x, y + 0.87, z + 0.34, 0.39, 0.034, 0.038)
    d.block(steel, x + 0.12, y + 0.33, z, 0.038, 0.66, 0.04)
  }
  function shelter(d: District, x: number, y: number, z: number, side: number, title: string, color: string) {
    for (const dz of [-1.66, 1.66]) {
      d.block(steel, x + side * 0.42, y + 1.11, z + dz, 0.095, 2.22, 0.095)
      d.beam(steel, [x + side * 0.42, y + 1.88, z + dz], [x - side * 0.6, y + 2.31, z + dz], 0.08)
    }
    d.block(steel, x, y + 2.31, z, 1.43, 0.16, 3.68)
    d.block(cream, x - side * 0.7, y + 2.23, z, 0.09, 0.28, 3.73)
    plaque(d, x - side * 0.75, y + 2.24, z, side, 3.61, 0.31, title, color)
    bench(d, x + side * 0.17, y, z, side)
  }
  function kiosk(d: District, x: number, z: number) {
    d.block(red, x, 1.11, z, 0.93, 2.22, 0.99)
    for (const side of [-1, 1]) {
      d.block(glass, x + side * 0.47, 1.11, z, 0.028, 1.57, 0.77)
      for (const dz of [-0.24, 0, 0.24]) d.block(red, x + side * 0.5, 1.11, z + dz, 0.035, 1.58, 0.025)
      for (let k = 0; k < 5; k++) d.block(red, x + side * 0.5, 0.5 + k * 0.29, z, 0.035, 0.027, 0.77)
      plaque(d, x + side * 0.475, 2.001, z, -side, 0.81, 0.2, 'TELEPHONE', '#8f2726')
    }
    d.put(canopy, red, x, 2.32, z, 1.38, 0.27, 1.43, Math.PI / 8)
    d.block(steel, x, 0.06, z, 1.03, 0.12, 1.09)
  }
  function bus(d: District, x: number, z: number) {
    const base = 0.09
    d.block(steel, x, base + 0.52, z, 2.06, 0.28, 8.0)
    d.block(red, x, base + 2.1, z, 2.23, 2.99, 8.1)
    d.block(cream, x, base + 3.62, z, 2.25, 0.11, 8.13)
    for (const side of [-1, 1]) {
      for (const dz of [-2.65, 2.55]) {
        const xx = x + side * 1.03
        d.dummy.position.set(xx, base + 0.46, z + dz)
        d.dummy.rotation.set(0, 0, Math.PI / 2)
        d.dummy.scale.set(0.92, 0.32, 0.92)
        d.record(cylinder, rubber)
        d.dummy.position.x += side * 0.17
        d.dummy.scale.set(0.45, 0.04, 0.45)
        d.record(cylinder, steel)
      }
      for (let k = 0; k < 7; k++)
        for (const dy of [1.6, 2.97])
          d.block(glass, x + side * 1.127, base + dy, z - 3.48 + k * 1.04, 0.035, 0.82, 0.87)
      d.block(cream, x + side * 1.13, base + 2.29, z, 0.037, 0.068, 7.94)
    }
    for (const dy of [1.72, 2.95]) d.block(glass, x, base + dy, z + 4.065, 1.98, 0.86, 0.037)
    for (const side of [-1, 1]) d.block(cream, x + side * 0.82, base + 0.9, z + 4.07, 0.27, 0.15, 0.05)
  }
  function meter(d: District, x: number, y: number, z: number) {
    d.put(cylinder, steel, x, y + 0.56, z, 0.085, 1.12, 0.085)
    d.block(green, x, y + 1.17, z, 0.22, 0.32, 0.17)
    d.block(cream, x, y + 1.19, z + 0.09, 0.15, 0.1, 0.022)
  }
  function cafe(d: District, x: number, y: number, z: number) {
    d.put(cylinder, steel, x, y + 0.42, z, 0.11, 0.84, 0.11)
    d.put(cylinder, wood, x, y + 0.86, z, 1.12, 0.09, 1.12)
    d.put(cylinder, brass, x, y + 1.68, z, 0.044, 1.63, 0.044)
    d.put(canopy, cream, x, y + 2.65, z, 2.45, 0.37, 2.45, Math.PI / 8)
    for (const dz of [-0.91, 0.91]) {
      d.block(steel, x, y + 0.22, z + dz, 0.37, 0.44, 0.36)
      d.block(wood, x, y + 0.46, z + dz, 0.46, 0.075, 0.44)
      d.block(wood, x, y + 0.7, z + dz + Math.sign(dz) * 0.2, 0.43, 0.47, 0.063)
    }
  }
  return { plaque, bench, bike, shelter, kiosk, bus, meter, cafe }
}
