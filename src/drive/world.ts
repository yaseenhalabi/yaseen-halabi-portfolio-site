import * as T from 'three'
import { box, canvasMap, seeded, solid, sphere } from './geometry'
import { marks, stops } from './journey'

const pole = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  roof = new T.ConeGeometry(0.707, 1, 4),
  cone = new T.ConeGeometry(0.5, 1, 28)
roof.rotateY(Math.PI * 0.25)
const v1 = new T.Vector3(),
  v2 = new T.Vector3(),
  up = new T.Vector3(0, 1, 0)
class District {
  group = new T.Group()
  batches = new Map<T.Material, Map<T.BufferGeometry, T.Matrix4[]>>()
  dummy = new T.Object3D()
  put(
    geo: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rz = 0,
  ) {
    this.dummy.position.set(x, y, z)
    this.dummy.scale.set(w, h, d)
    this.dummy.rotation.set(0, ry, rz)
    this.record(geo, mat)
  }
  record(geo: T.BufferGeometry, mat: T.Material) {
    let geometries = this.batches.get(mat)
    if (!geometries) {
      geometries = new Map()
      this.batches.set(mat, geometries)
    }
    let transforms = geometries.get(geo)
    if (!transforms) {
      transforms = []
      geometries.set(geo, transforms)
    }
    this.dummy.updateMatrix()
    transforms.push(this.dummy.matrix.clone())
  }
  block(mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.put(box, mat, x, y, z, w, h, d)
  }
  beam(mat: T.Material, a: number[], b: number[], w: number, square = false) {
    v1.set(a[0], a[1], a[2])
    v2.set(b[0], b[1], b[2]).sub(v1)
    this.dummy.position.copy(v1).addScaledVector(v2, 0.5)
    this.dummy.scale.set(w, v2.length(), w)
    this.dummy.quaternion.setFromUnitVectors(up, v2.normalize())
    this.record(square ? box : pole, mat)
  }
  finish() {
    this.batches.forEach((gs, mat) =>
      gs.forEach((transforms, geo) => {
        const m = new T.InstancedMesh(geo, mat, transforms.length)
        transforms.forEach((t, i) => m.setMatrixAt(i, t))
        m.castShadow = transforms.length < 1200
        m.receiveShadow = true
        m.computeBoundingSphere()
        this.group.add(m)
      }),
    )
    this.batches.clear()
    return this.group
  }
}
const terrain = (s: number) =>
  s < 425 || s > 710
    ? 0
    : 3.9 * Math.sin(((s - 425) / 285) * Math.PI * 4) * Math.sin(((s - 425) / 285) * Math.PI) ** 2
export { terrain }

function makeCorn() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const random = seeded(21)
  const vertex = (x: number, y: number, z: number, hex: number) => {
    positions.push(x, y, z)
    const c = new T.Color(hex)
    colors.push(c.r, c.g, c.b)
    return positions.length / 3 - 1
  }
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2,
      b = a + Math.PI / 2
    const i = vertex(0.018 * Math.cos(a), 0, 0.018 * Math.sin(a), 0x747139)
    vertex(0.018 * Math.cos(b), 0, 0.018 * Math.sin(b), 0x747139)
    vertex(0.01 * Math.cos(b), 1.86, 0.01 * Math.sin(b), 0xc3ae67)
    vertex(0.01 * Math.cos(a), 1.86, 0.01 * Math.sin(a), 0xb29954)
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  for (let l = 0; l < 9; l++) {
    const a = l * 2.36 + 0.25 * random(),
      y = 0.22 + l * 0.17,
      len = 0.36 + Math.sin((l / 9) * Math.PI) * 0.27
    const start = positions.length / 3
    for (let k = 0; k <= 4; k++) {
      const t = k / 4,
        radius = t * len,
        w = (0.025 + 0.076 * Math.sin(t * Math.PI)) * (1 - t * 0.96)
      for (const side of [-1, 1])
        vertex(
          Math.cos(a) * radius + side * Math.sin(a) * w,
          y + 0.42 * Math.sin(t * 2.6) - 0.31 * t * t,
          Math.sin(a) * radius - side * Math.cos(a) * w,
          k < 2 ? 0x666c32 : l % 2 ? 0x8e9344 : 0xafaa55,
        )
      if (k) {
        const i = start + 2 * k
        indices.push(i - 2, i - 1, i, i - 1, i + 1, i)
      }
    }
  }
  for (let k = 0; k < 7; k++) {
    const a = k * 0.91,
      i = vertex(0, 1.82, 0, 0xbc9658)
    vertex(0.014, 1.9, 0, 0xf7df8b)
    vertex(0.14 * Math.cos(a), 2.09 + random() * 0.13, 0.14 * Math.sin(a), 0xe3c775)
    indices.push(i, i + 1, i + 2)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
function facade(base: string, modern = false, dusk = false) {
  const rng = seeded(base.charCodeAt(1) * 16 + base.charCodeAt(3))
  const map = canvasMap(256, 384, (c) => {
    c.fillStyle = base
    c.fillRect(0, 0, 256, 384)
    if (!modern) {
      for (let i = 0; i < 96; i++) {
        c.fillStyle = 'rgba(40,27,20,.12)'
        c.fillRect(0, i * 4, 256, 0.65)
        for (let j = 0; j < 20; j++) c.fillRect(j * 16 + (i % 2) * 8, i * 4, 0.7, 4)
      }
    }
    for (let row = 0; row < 6; row++)
      for (let col = 0; col < 4; col++) {
        const x = col * 64 + (modern ? 3 : 10),
          y = row * 64 + (modern ? 3 : 10),
          w = modern ? 59 : 41,
          h = modern ? 56 : 42
        c.fillStyle = modern ? '#81929a' : '#67594c'
        c.fillRect(x - 3, y - 3, w + 6, h + 7)
        const grad = c.createLinearGradient(x, y, x + w, y + h)
        const lit = dusk && rng() > 0.47
        grad.addColorStop(0, lit ? '#f9cd82' : modern ? '#aac5ce' : '#99a9aa')
        grad.addColorStop(1, lit ? '#ad773c' : modern ? '#435e70' : '#434e50')
        c.fillStyle = grad
        c.fillRect(x, y, w, h)
        c.fillStyle = 'rgba(34,35,35,.75)'
        c.fillRect(x + w / 2 - 1, y, 2, h)
        c.fillRect(x, y + h * 0.45, w, 2)
        if (rng() > 0.52) {
          c.fillStyle = 'rgba(235,224,194,.42)'
          c.fillRect(x + 1, y + 1, w - 2, rng() * 18)
        }
        if (!modern) {
          c.fillStyle = '#c1b6a1'
          c.fillRect(x - 5, y + h + 2, w + 10, 3)
        }
      }
  })
  return new T.MeshStandardMaterial({ map, roughness: modern ? 0.42 : 0.85, metalness: modern ? 0.2 : 0 })
}
function signTexture(i: number, narrow: boolean) {
  const last = i === stops.length,
    s = stops[i]
  const w = narrow ? 760 : 1152,
    h = last ? 360 : narrow ? 780 : 638
  return canvasMap(w, h, (c) => {
    c.fillStyle = last ? '#f2f1ec' : '#124442'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = last ? '#a6aaa5' : '#dbe8d8'
    c.lineWidth = 4
    c.strokeRect(17, 17, w - 34, h - 34)
    c.fillStyle = last ? '#202725' : '#fcf5df'
    if (last) {
      c.textAlign = 'center'
      c.font = '600 142px Georgia'
      c.fillText('Incoming soon...', w / 2, h * 0.62, w - 96)
      return
    }
    const x = 50
    let y = 86
    c.font = '500 38px sans-serif'
    c.fillText(s.city, x, y)
    y += narrow ? 95 : 101
    c.font = 'bold ' + (narrow ? 58 : 76) + 'px Georgia'
    c.fillText(s.title, x, y, w - 2 * x)
    y += 31
    c.fillRect(x, y, w - 2 * x, 3)
    c.font = (narrow ? 44 : 46) + 'px sans-serif'
    y += narrow ? 70 : 69
    let line = ''
    for (const word of s.story.split(' ')) {
      const next = line ? line + ' ' + word : word
      if (c.measureText(next).width > w - 2 * x && line) {
        c.fillText(line, x, y)
        y += narrow ? 56 : 59
        line = word
      } else line = next
    }
    c.fillText(line, x, y)
    for (const bx of [32, w - 32])
      for (const by of [32, h - 32]) {
        c.fillStyle = '#b1bdb3'
        c.beginPath()
        c.arc(bx, by, 4, 0, 2 * Math.PI)
        c.fill()
      }
  })
}
export function createWorld() {
  const world = new T.Group(),
    rng = seeded(12097),
    districts: T.Group[] = []
  const timber = solid(0x756347),
    copper = solid(0x74664f),
    iron = solid(0x374345),
    ivory = solid(0xd1c9ad),
    stone = solid(0xb9ae96),
    brick = solid(0x965b42),
    slate = solid(0x57564c),
    chalk = solid(0xf6f5f2),
    whiteTrim = solid(0xe9e8e3)
  const fac = [
    facade('#985c48'),
    facade('#a18e72'),
    facade('#778997', true),
    facade('#b59c83'),
    facade('#895742', false, true),
    facade('#a6af9a'),
    facade('#b0968e'),
  ]
  const roadTex = new T.TextureLoader().load('/drive/asphalt.jpg')
  roadTex.colorSpace = T.SRGBColorSpace
  roadTex.anisotropy = 8
  roadTex.wrapS = roadTex.wrapT = T.RepeatWrapping
  roadTex.repeat.set(1, 1)
  const asphalt = new T.MeshStandardMaterial({ map: roadTex, roughness: 0.96 }),
    gravel = solid(0xaf9c78),
    line = solid(0xdfd7bb),
    grass = solid(0xa2a16b)
  const ground = new District()
  for (let s = -50; s < 1110; s += 5) {
    const y = terrain(s),
      y2 = terrain(s + 5)
    for (const [mat, w, x, dy] of [
      [grass, 300, 0, -0.13],
      [gravel, 5.75, 0, -0.068],
      [asphalt, 4.55, 0, 0],
      [line, 0.062, -2.16, 0.011],
      [line, 0.062, 2.16, 0.011],
    ] as const) {
      const obj = ground.dummy
      obj.position.set(x, (y + y2) / 2 + dy - 0.04, -s - 2.5)
      obj.rotation.set(Math.atan2(y2 - y, 5), 0, 0)
      obj.scale.set(w, 0.08, Math.hypot(5, y2 - y) + 0.025)
      ground.record(box, mat)
    }
  }
  world.add(ground.finish())
  ground.group.traverse((o) => {
    o.castShadow = false
  })
  const corn = makeCorn(),
    cornMat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.96 })
  const breeze = { value: 0 }
  cornMat.onBeforeCompile = (shader) => {
    shader.uniforms.prairieTime = breeze
    shader.vertexShader =
      'uniform float prairieTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       vec3 stalk = instanceMatrix[3].xyz;
       float gust = sin(prairieTime * 1.8 + stalk.x * .42 + stalk.z * .23);
       transformed.x += position.y * position.y * (.014 + .022 * gust);
       transformed.z += position.y * position.y * .011 * sin(prairieTime + stalk.z * .35);`,
      )
  }
  const elmMap = new T.TextureLoader().load('/drive/elm.webp')
  elmMap.colorSpace = T.SRGBColorSpace
  const canopy = new T.MeshStandardMaterial({
    map: elmMap,
    alphaTest: 0.42,
    side: T.DoubleSide,
    roughness: 1,
  })
  const treePlane = new T.PlaneGeometry(1, 1)
  function tree(d: District, x: number, y: number, z: number, h: number) {
    const twist = rng() * Math.PI
    for (let i = 0; i < 3; i++)
      d.put(treePlane, canopy, x, y + h * 0.49, z, h * 0.87, h, 1, twist + (i * Math.PI) / 3)
  }
  function building(
    d: District,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    depth: number,
    m: T.Material,
    trim = ivory,
  ) {
    d.block(m, x, y + h / 2, z, w, h, depth)
    d.block(trim, x, y + h + 0.08, z, w + 0.34, 0.22, depth + 0.34)
    d.block(trim, x, y + 0.22, z, w + 0.23, 0.43, depth + 0.23)
  }
  function lamp(d: District, x: number, y: number, z: number) {
    const s = Math.sign(x)
    d.put(pole, iron, x, y + 2.5, z, 0.11, 5, 0.11)
    d.beam(iron, [x, y + 4.7, z], [x - s * 0.85, y + 5.15, z], 0.085)
    d.put(sphere, ivory, x - s * 0.9, y + 5.1, z, 0.22, 0.1, 0.16)
  }
  function campus(d: District, x: number, z: number, dusk: boolean) {
    const m = dusk ? fac[4] : fac[0]
    building(d, x, 0, z, 12, 5.6, 20, m)
    d.put(roof, slate, x, 6.83, z, 13, 2.48, 21)
    for (let i = -2; i <= 2; i++) d.put(pole, ivory, x - 6.68, 2.28, z + i * 1.05, 0.42, 4.5, 0.42)
    d.block(ivory, x - 6.9, 4.55, z, 2.8, 0.42, 6.6)
    d.put(roof, slate, x - 6.9, 5.25, z, 3, 1.1, 6.7)
    for (let j = 0; j < 3; j++)
      d.block(stone, x - 7.35 - j * 0.28, 0.29 - j * 0.09, z, 1.4, 0.2, 6.8 + j * 0.3)
    for (let i = 0; i < 3; i++) {
      d.put(pole, brick, x + 2, 1 + i * 0.01, z + 12 + i * 4, 1.28, 2.05, 1.28)
      d.put(sphere, ivory, x + 2, 2.14, z + 12 + i * 4, 0.59, 0.24, 0.59)
    }
  }
  function bridge(d: District, x: number, z: number, london: boolean) {
    const span = london ? 39 : 32,
      deck = 6.5
    d.block(london ? stone : iron, x, deck, z, 4, 0.65, span)
    for (const s of [-1, 1])
      for (const side of [-1, 1]) {
        const zz = z + s * span * 0.4,
          xx = x + side * 2
        if (london) {
          building(d, xx, 0, zz, 2.3, 13.8, 3, fac[1], stone)
          d.put(roof, slate, xx, 15.4, zz, 2.8, 3.4, 3.5)
          for (let j = 0; j < 10; j++) {
            const t = j / 10,
              t2 = (j + 1) / 10
            const y = 13 - 5.5 * Math.sin(t * Math.PI),
              yn = 13 - 5.5 * Math.sin(t2 * Math.PI)
            const a = z - span * 0.4 + t * span * 0.8,
              b = z - span * 0.4 + t2 * span * 0.8
            d.beam(iron, [xx, y, a], [xx, yn, b], 0.17)
            d.beam(iron, [xx, y, a], [xx, deck, a], 0.055)
          }
        } else {
          for (let i = 0; i < 6; i++) {
            const a = z - span / 2 + (i * span) / 6
            d.beam(iron, [xx, deck, a], [xx, deck + 3.5, a + span / 12], 0.18, true)
            d.beam(iron, [xx, deck + 3.5, a + span / 12], [xx, deck, a + span / 6], 0.18, true)
          }
        }
      }
  }
  const farm = new District()
  for (const side of [-1, 1]) {
    for (let row = 0; row < 22; row++)
      for (let k = 0; k < 130; k++) {
        const s = -27 + k * 0.52 + rng() * 0.22,
          x = side * (3.48 + row * 0.78 + rng() * 0.18)
        if (s > 25 && (side === 1 ? x < 16 : x > -16)) continue
        const h = 0.79 + rng() * 0.34
        farm.put(corn, cornMat, x, 0, -s, h, h, h, rng() * 6.28)
      }
    for (let k = 0; k < 32; k++) {
      const z = 22 - k * 2.9,
        x = side * 2.95
      if (side === -1 && Math.abs(z + marks[0]) < 8) continue
      farm.block(timber, x, 0.42, z, 0.115, 0.85, 0.12)
      for (const y of [0.35, 0.68]) farm.block(timber, x, y, z - 1.45, 0.055, 0.077, 2.92)
    }
  }
  for (let k = 0; k < 6; k++) {
    const z = 27 - k * 18,
      x = -4.25
    farm.put(pole, timber, x, 3.35, z, 0.21, 6.7, 0.21)
    farm.block(timber, x, 6.2, z, 2.3, 0.17, 0.18)
    for (const off of [-0.92, 0, 0.92]) {
      farm.put(pole, ivory, x + off, 6.43, z, 0.1, 0.31, 0.1)
      farm.beam(iron, [x + off, 6.5, z], [x + off, 6.11, z - 9], 0.017)
      farm.beam(iron, [x + off, 6.11, z - 9], [x + off, 6.5, z - 18], 0.017)
    }
  }
  for (let k = 0; k < 3; k++) {
    const x = -17 - k * 3.85,
      z = -20 + k
    farm.put(pole, stone, x, 4.9, z, 3.55, 9.8, 3.55)
    farm.put(cone, silverMaterial(), x, 10.45, z, 3.8, 1.3, 3.8)
    for (let n = 0; n < 18; n++) farm.put(pole, copper, x, 0.55 + n * 0.51, z, 3.6, 0.043, 3.6)
  }
  // Weathered vertical siding, white trim, cross-braced doors and a metal roof.
  farm.block(brick, 23, 2.05, -24, 7, 4.1, 10)
  farm.put(roof, slate, 23, 5.24, -24, 8.1, 2.4, 11)
  for (let k = 0; k < 38; k++) farm.block(timber, 19.48, 2.04, -28.8 + k * 0.258, 0.035, 4.05, 0.027)
  for (let k = 0; k < 25; k++) farm.block(timber, 19.57 + k * 0.285, 2.04, -18.98, 0.04, 4.05, 0.025)
  farm.block(timber, 23, 1.58, -18.93, 3.05, 3.12, 0.12)
  for (const s of [-1, 1]) {
    farm.block(ivory, 23 + s * 1.54, 1.6, -18.83, 0.11, 3.24, 0.09)
    farm.beam(ivory, [23 + s * 1.5, 0.12, -18.81], [23 - s * 1.5, 3.07, -18.81], 0.12, true)
  }
  farm.block(ivory, 23, 3.17, -18.83, 3.18, 0.12, 0.09)
  for (let k = 0; k < 34; k++)
    tree(farm, (k % 2 ? 1 : -1) * (23 + rng() * 45), 0, 28 - rng() * 99, 3 + rng() * 5)
  world.add(farm.finish())
  const boundaries = [20, 64, 132, 254, 421, 700, 1100]
  for (let i = 0; i < 6; i++) {
    const d = new District(),
      begin = boundaries[i],
      end = boundaries[i + 1]
    for (let s = begin + 3; s < end; s += i === 5 ? 15 : 10) {
      const y = terrain(s),
        z = -s
      for (const side of [-1, 1]) {
        const x = side * (i === 5 ? 13 : 8.8 + rng() * 2.9)
        const rise = terrain(s + 5) - terrain(s - 5)
        d.dummy.position.set(side * 4.2, y + 0.021, z)
        d.dummy.rotation.set(Math.atan2(rise, 10), 0, 0)
        d.dummy.scale.set(3.65, 0.115, Math.hypot(10, rise) + 0.02)
        d.record(box, i === 5 ? whiteTrim : stone)
        if (side === -1 && i < 5 && Math.abs(s - marks[i]) < 12) continue
        if (i === 0 || i === 3) {
          if (side === 1 && Math.abs(s - marks[i]) < 16) continue
          tree(d, x, y, z, 4 + rng() * 2)
          if (i === 3) lamp(d, side * 4.8, y, z)
        }
        if (i === 1) {
          const h = 10 + rng() * 18
          building(d, x, y, z, 5.4, h, 8.7, fac[Math.floor(rng() * 3)])
          building(d, x * 2.7, y, z, 6, h * 1.6, 8, fac[2], iron)
          d.block(iron, x, y + h + 1, z, 2.7, 2, 3.3)
          if (Math.abs(s - marks[i]) > 10) d.block(iron, side * 3.32, 2.95, z, 0.26, 5.9, 0.35)
          if (Math.abs(s - marks[i]) > 10) {
            d.block(iron, side * 3.32, 5.9, z, 0.34, 0.46, 10.1)
            for (let t = 0; t < 4; t++)
              d.beam(
                iron,
                [side * 3.32, 4.9, z + t * 2.5 - 5],
                [side * 3.32, 5.9, z + t * 2.5 - 3.75],
                0.13,
                true,
              )
            d.block(iron, 0, 6.22, z, 7.15, 0.27, 0.27)
            if (side === 1) d.block(copper, 0, 6.5, z, 7.15, 0.21, 10.02)
          }
        }
        if (i === 2) {
          if (side === -1) {
            building(d, x, y, z, 5.5, 6 + rng() * 5, 8.85, fac[3])
            d.block(brick, x, 10, z, 1.3, 2.5, 0.8)
          } else {
            d.block(stone, 6.6, 1.0, z, 0.38, 2, 10.05)
            d.block(stone, 6.6, 2.04, z, 0.6, 0.16, 10.05)
          }
          lamp(d, side * 4.55, y, z)
        }
        if (i === 4) {
          const m = fac[5 + (s % 20 > 10 ? 1 : 0)]
          for (let k = 0; k < 2; k++) {
            const zz = z + k * 4.7,
              xh = x + side * (k * 0.36),
              h = 5.5 + rng() * 2.8
            building(d, xh, y, zz, 5.4, h, 4.5, m)
            d.put(roof, slate, xh, y + h + 0.9, zz, 6, 1.7, 4.9)
            d.put(pole, m, xh - side * 2.7, y + h * 0.55, zz, 2.1, h * 0.65, 2.5)
            d.put(cone, ivory, xh - side * 2.7, y + h * 0.91, zz, 2.4, 0.8, 2.8)
            for (let k = 0; k < 4; k++)
              d.block(stone, xh - side * (2.9 + 0.22 * k), y + 0.65 - k * 0.16, zz + 1.54, 0.55, 0.25, 1.02)
          }
          d.dummy.position.set(side * 0.72, y + 0.014, z)
          d.dummy.rotation.set(Math.atan2(rise, 10), 0, 0)
          d.dummy.scale.set(0.047, 0.025, Math.hypot(10, rise) + 0.025)
          d.record(box, iron)
        }
        if (i === 5) {
          const h = 5 + rng() * 22
          building(d, x, y, z, 7, h, 12, chalk, whiteTrim)
          d.block(chalk, x, y + h + 1, z, 4.5, 2, 6)
          d.block(chalk, x * 2, y + h * 0.75, z, 8, h * 1.5, 14)
        }
      }
    }
    if (i === 0) {
      campus(d, 19, -42, false)
      campus(d, -21, -53, false)
      // Bronze figure with extended arms on a limestone plinth at the campus gate.
      d.block(stone, 8, 0.62, -43, 2.1, 1.24, 1.65)
      d.put(sphere, iron, 8, 2.22, -43, 0.41, 0.95, 0.33)
      d.put(sphere, iron, 8, 3.25, -43, 0.25, 0.28, 0.24)
      for (const s of [-1, 1]) d.beam(iron, [8 + s * 0.25, 2.68, -43], [8 + s * 1.02, 2.38, -42.7], 0.18)
    }
    if (i === 1) {
      bridge(d, 17, -96, false)
      // Stepped Chicago skyscraper with twin antenna masts and a passing L train.
      for (let k = 0; k < 3; k++) {
        const x = 37 + k * 3.6,
          h = 32 + k * 6.8
        building(d, x, 0, -83, 4, h, 7, fac[2], iron)
        if (k > 0) d.put(pole, ivory, x, h + 2.7, -83, 0.11, 5.5, 0.11)
      }
      for (let k = 0; k < 3; k++) {
        const z = -117 - k * 7.3
        d.block(stone, 0, 7.65, z, 2.55, 2.1, 7)
        for (const side of [-1, 1])
          for (let n = 0; n < 6; n++) d.block(iron, side * 1.29, 7.9, z - 2.7 + n * 1.02, 0.05, 0.68, 0.74)
      }
    }
    if (i === 2) {
      d.block(solid(0x578180, 0.21, 0.45), 26, -0.055, -193, 38, 0.14, 122)
      bridge(d, 20, -188, true)
      d.block(stone, 20, 13.3, -188, 3.2, 0.55, 31)
      for (const side of [-1, 1])
        for (const bank of [-1, 1]) {
          const x = 20 + side * 2,
            z = -188 + bank * 15.6
          for (const off of [-1, 1]) {
            d.put(pole, stone, x + off * 0.99, 13.95, z, 0.38, 2.4, 0.38)
            d.put(cone, slate, x + off * 0.99, 15.55, z, 0.58, 1.1, 0.58)
          }
        }
      d.block(solid(0xad241c), -6.1, 1.8, -204, 2.3, 3.55, 8.5)
      for (let k = 0; k < 8; k++)
        for (const h of [1.45, 2.85]) d.block(fac[2], -4.935, h, -207.6 + k, 0.03, 0.77, 0.74)
    }
    if (i === 3) {
      campus(d, 19, -343, true)
      for (let k = 0; k < 6; k++) {
        const s = 311 + k * 14
        building(d, -13, 0, -s, 8, 7 + (k % 3) * 2, 11, fac[4])
      }
      for (let k = 0; k < 8; k++) {
        const z = -335 - k * 1.1
        for (const dz of [-0.42, 0.42])
          d.put(newWheel, iron, 4.4, 0.35, z + dz, 0.64, 0.64, 0.64, Math.PI / 2)
        d.beam(copper, [4.4, 0.35, z - 0.42], [4.4, 0.86, z], 0.06)
      }
    }
    if (i === 4) {
      d.block(solid(0x64878a, 0.3, 0.39), 56, -0.055, -573, 62, 0.1, 77)
      const red = solid(0xb05d41)
      const x = 34,
        z = -573
      for (const dz of [-20, 20]) {
        for (const off of [-2.9, 2.9]) d.block(red, x + off, 12, z + dz, 0.9, 24, 1.3)
        for (const h of [11, 16, 21]) d.block(red, x, h, z + dz, 6.8, 0.82, 1.1)
      }
      d.block(slate, x, 7, z, 6, 0.6, 85)
      for (const side of [-1, 1])
        for (let k = 0; k < 20; k++) {
          const t = k / 20,
            n = (k + 1) / 20
          d.beam(
            red,
            [x + side * 2.9, 23 - 12 * Math.sin(Math.PI * t), z - 20 + t * 40],
            [x + side * 2.9, 23 - 12 * Math.sin(Math.PI * n), z - 20 + n * 40],
            0.2,
          )
        }
    }
    const g = d.finish()
    world.add(g)
    districts.push(g)
  }
  const posts = solid(0x858d83, 0.5, 0.45),
    signs: T.Mesh<T.BoxGeometry, T.MeshStandardMaterial>[] = [],
    narrowSigns: T.Texture[] = [],
    wideSigns: T.Texture[] = []
  for (let i = 0; i <= stops.length; i++) {
    const s = i === 5 ? marks[5] + 88 : marks[i] + 1.9,
      end = i === 5
    const group = new T.Group()
    group.rotation.y = end ? -0.38 : -Math.PI / 2
    group.position.set(end ? 4.88 : 3.55, terrain(s), -s)
    const w = end ? 4.3 : 8.55,
      h = end ? 1.65 : 4.72
    for (const x of [-w * 0.28, w * 0.28]) {
      const p = new T.Mesh(box, posts)
      const postHeight = end ? 2.45 : 4.2
      p.position.set(x, postHeight / 2, 0)
      p.scale.set(0.1, postHeight, 0.1)
      group.add(p)
    }
    const tex = signTexture(i, false)
    wideSigns.push(tex)
    narrowSigns.push(signTexture(i, true))
    const board = new T.Mesh(
      new T.BoxGeometry(w, h, 0.12),
      new T.MeshStandardMaterial({ map: tex, roughness: 0.87 }),
    )
    board.position.y = (end ? 1.25 : 1.78) + h / 2
    group.add(board)
    signs.push(board)
    world.add(group)
  }
  function resize(narrow: boolean) {
    signs.forEach((s, i) => {
      const compact = narrow && i < 5
      s.material.map = compact ? narrowSigns[i] : wideSigns[i]
      s.scale.x = compact ? 0.6 : 1
      s.scale.y = compact ? 1.1 : 1
      s.material.needsUpdate = true
    })
  }
  const palette = [grass, gravel, line].map((m) => m.color.clone())
  const winter = new T.Color(0xf2f1eb)
  function update(distance: number, clock: number) {
    breeze.value = clock
    const white = T.MathUtils.smoothstep(distance, 700, 935)
    ;[grass, gravel, line].forEach((m, i) => m.color.copy(palette[i]).lerp(winter, white))
    asphalt.emissive.setRGB(white * 0.8, white * 0.8, white * 0.78)
    farm.group.visible = distance < 91
    districts.forEach((g, i) => {
      const start = boundaries[i]
      g.visible = distance > start - (i === 0 ? 70 : i === 5 ? 50 : 26) && distance < boundaries[i + 1] + 38
      if (g.visible) {
        g.scale.y =
          i === 0
            ? 1
            : T.MathUtils.smoothstep(distance, start - (i === 5 ? 50 : 26), start + 5) * 0.997 + 0.003
      }
    })
    for (let i = 0; i < signs.length; i++)
      signs[i].parent!.visible = Math.abs(distance - (i === 5 ? marks[5] + 88 : marks[i])) < 100
  }
  return { world, update, resize }
}
const newWheel = new T.TorusGeometry(0.48, 0.052, 6, 18)
function silverMaterial() {
  return solid(0xaca99b, 0.39, 0.64)
}
