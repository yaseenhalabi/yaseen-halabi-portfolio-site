import * as T from 'three'
import { box, canvasMap, seeded, solid, sphere } from './geometry'
import { District } from './district'
import { addFieldFlowers, addRidge, paving, riverWater } from './landscape'
import { marks, stops } from './journey'

const pole = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  roof = new T.ConeGeometry(0.707, 1, 4),
  cone = new T.ConeGeometry(0.5, 1, 28)
roof.rotateY(Math.PI * 0.25)
const terrain = (s: number) =>
  s < 425 || s > 710
    ? 0
    : 3.9 * Math.sin(((s - 425) / 285) * Math.PI * 4) * Math.sin(((s - 425) / 285) * Math.PI) ** 2
export { terrain }

function makeCorn(distant = false) {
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
    const i = vertex(0.018 * Math.cos(a), 0, 0.018 * Math.sin(a), 0x4a812a)
    vertex(0.018 * Math.cos(b), 0, 0.018 * Math.sin(b), 0x4a812a)
    vertex(0.01 * Math.cos(b), 1.86, 0.01 * Math.sin(b), 0xc3ae67)
    vertex(0.01 * Math.cos(a), 1.86, 0.01 * Math.sin(a), 0xb29954)
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  const segments = distant ? 2 : 5
  for (let l = 0; l < 9; l += distant ? 2 : 1) {
    const a = l * 2.36 + 0.25 * random(),
      y = 0.22 + l * 0.17,
      len = 0.36 + Math.sin((l / 9) * Math.PI) * 0.27
    const start = positions.length / 3
    // A folded midrib and drooping tip catch different facets of the sunlight.
    for (let k = 0; k <= segments; k++) {
      const t = k / segments,
        radius = t * len
      const w = (0.024 + 0.085 * Math.sin(t * Math.PI)) * (1 - t * 0.96)
      for (const side of [-1, 0, 1]) {
        const edge = side * w
        vertex(
          Math.cos(a) * radius + Math.sin(a) * edge,
          y + 0.42 * Math.sin(t * 2.6) - 0.31 * t * t + (side === 0 ? w * 0.35 : 0),
          Math.sin(a) * radius - Math.cos(a) * edge,
          k < 2 ? 0x235c23 : side === 0 ? 0x9bc34d : l % 2 ? 0x66ab32 : 0x449333,
        )
      }
      if (k) {
        const i = start + 3 * k
        indices.push(i - 3, i - 2, i, i - 2, i + 1, i, i - 2, i - 1, i + 1, i - 1, i + 2, i + 1)
      }
    }
  }
  for (let k = 0; k < 7; k++) {
    const a = k * 0.91,
      i = vertex(0, 1.82, 0, 0xa37721)
    vertex(0.014, 1.9, 0, 0xf7df8b)
    vertex(0.14 * Math.cos(a), 2.09 + random() * 0.13, 0.14 * Math.sin(a), 0xf9bd46)
    indices.push(i, i + 1, i + 2)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
function facade(base: string, modern = false, dusk = false, house = false) {
  const rng = seeded(base.charCodeAt(1) * 16 + base.charCodeAt(3))
  const map = canvasMap(256, 384, (c) => {
    c.fillStyle = base
    c.fillRect(0, 0, 256, 384)
    if (house) {
      for (let y = 4; y < 384; y += 8) {
        c.fillStyle = 'rgba(40,45,53,.27)'
        c.fillRect(0, y, 256, 1)
        c.fillStyle = 'rgba(250,245,218,.3)'
        c.fillRect(0, y + 1, 256, 1)
      }
    } else if (!modern) {
      for (let i = 0; i < 96; i++) {
        c.fillStyle = 'rgba(40,27,20,.12)'
        c.fillRect(0, i * 4, 256, 0.65)
        for (let j = 0; j < 20; j++) c.fillRect(j * 16 + (i % 2) * 8, i * 4, 0.7, 4)
      }
    }
    for (let row = 0; row < (house ? 3 : 6); row++)
      for (let col = 0; col < (house ? 3 : 4); col++) {
        const x = col * (house ? 85 : 64) + (modern ? 3 : 10),
          y = row * (house ? 128 : 64) + (modern ? 3 : 10),
          w = modern ? 59 : house ? 51 : 41,
          h = modern ? 56 : house ? 78 : 42
        c.fillStyle = house ? '#f6e8cd' : modern ? '#81929a' : '#67594c'
        c.fillRect(x - 3, y - 3, w + 6, h + 7)
        const grad = c.createLinearGradient(x, y, x + w, y + h)
        const lit = dusk && rng() > 0.47
        grad.addColorStop(0, lit ? '#f9cd82' : modern ? '#83cce2' : '#87bbcb')
        grad.addColorStop(1, lit ? '#ad773c' : modern ? '#204873' : '#263e50')
        c.fillStyle = grad
        c.fillRect(x, y, w, h)
        // Reflected rooflines break up each pane below the sky reflection.
        c.fillStyle = 'rgba(15,44,63,.33)'
        const roofline = y + h * (0.51 + 0.23 * Math.sin(col * 1.7 + row))
        c.fillRect(x, roofline, w * 0.47, y + h - roofline)
        c.fillStyle = 'rgba(24,30,37,.83)'
        c.fillRect(x + w / 2 - 1, y, 2, h)
        c.fillRect(x, y + h * 0.45, w, 2)
        if (rng() > 0.52) {
          c.fillStyle = 'rgba(235,224,194,.42)'
          c.fillRect(x + 1, y + 1, w - 2, rng() * 18)
        }
        if (house) {
          for (let y = 4; y < 384; y += 8) {
            c.fillStyle = 'rgba(40,45,53,.27)'
            c.fillRect(0, y, 256, 1)
            c.fillStyle = 'rgba(250,245,218,.3)'
            c.fillRect(0, y + 1, 256, 1)
          }
        } else if (!modern) {
          c.fillStyle = '#c1b6a1'
          c.fillRect(x - 5, y + h + 2, w + 10, 3)
        }
      }
  })
  const relief = canvasMap(256, 384, (c) => {
    c.fillStyle = '#eeeeee'
    c.fillRect(0, 0, 256, 384)
    for (let y = 0; y < 384; y += house ? 128 : 64)
      for (let x = 0; x < 256; x += house ? 85 : 64) {
        c.fillStyle = '#484848'
        c.fillRect(
          x + (modern ? 3 : 10),
          y + (modern ? 3 : 10),
          modern ? 59 : house ? 51 : 41,
          modern ? 56 : house ? 78 : 42,
        )
      }
  })
  relief.colorSpace = T.NoColorSpace
  return new T.MeshStandardMaterial({
    map,
    roughnessMap: relief,
    roughness: 0.94,
    bumpMap: relief,
    bumpScale: modern ? 0.014 : 0.033,
    metalness: modern ? 0.38 : 0.06,
  })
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
export function createWorld(initialNarrow: boolean) {
  const world = new T.Group(),
    rng = seeded(12097),
    districts: T.Group[] = []
  const boundaries = [20, 64, 132, 254, 421, 700, 1100]
  const chicagoStart = boundaries[1]
  const farmEnd = chicagoStart - 5
  const timber = solid(0x756347),
    copper = solid(0x9d573a, 0.52, 0.35),
    iron = solid(0x26444d, 0.52, 0.45),
    ivory = solid(0xd1c9ad),
    stone = solid(0xc6bb9f),
    brick = solid(0xaf3824),
    slate = solid(0x374a57),
    chalk = solid(0xf6f5f2),
    whiteTrim = solid(0xe9e8e3)
  const facades = [
    () => facade('#b34e31'),
    () => facade('#dcad74'),
    () => facade('#366582', true),
    () => facade('#bb754f'),
    () => facade('#bc5032', false, true),
    () => facade('#65afa1', false, false, true),
    () => facade('#d48274', false, false, true),
    () => facade('#e4bb76', false, false, true),
    () => facade('#8699c1', false, false, true),
  ]
  const cachedFacades: T.MeshStandardMaterial[] = []
  function facadeAt(i: number) {
    return (cachedFacades[i] ??= facades[i]())
  }
  const textureLoader = new T.TextureLoader()
  function surfaceMap(file: string, repeatX: number, repeatY: number, color = true) {
    const tex = textureLoader.load('/drive/' + file)
    tex.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace
    tex.anisotropy = 8
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.repeat.set(repeatX, repeatY)
    return tex
  }
  const asphalt = new T.MeshStandardMaterial({
    color: 0x9aa4a6,
    map: surfaceMap('asphalt.webp', 1, 1),
    roughness: 0.86,
    normalMap: surfaceMap('asphalt-normal.webp', 1, 1, false),
    normalScale: new T.Vector2(0.65, 0.65),
  })
  const gravel = solid(0xe9cda1),
    line = solid(0xeae1b7),
    cityGround = solid(0x9c9994),
    grass = solid(0x99cf65)
  gravel.map = surfaceMap('shoulder.webp', 2.3, 2)
  grass.map = surfaceMap('meadow.webp', 66, 1.1)
  const paper = { value: 0 },
    wet = { value: 0 },
    breeze = { value: 0 }
  const sidewalk = paving(),
    water = riverWater(breeze)
  const teal = solid(0x187e94, 0.48, 0.38),
    vermilion = solid(0xc14424),
    navy = solid(0x193958)
  const shopGlass = solid(0x2b6579, 0.19, 0.52),
    gold = solid(0xeea73a, 0.42, 0.36)
  const lampGlass = solid(0xffe2a0, 0.27)
  lampGlass.emissive.set(0xf9a838)
  const grain = canvasMap(64, 256, (c) => {
    c.fillStyle = '#d7bb92'
    c.fillRect(0, 0, 64, 256)
    for (let i = 0; i < 360; i++) {
      c.strokeStyle = rng() > 0.5 ? 'rgba(91,58,36,.25)' : 'rgba(249,224,179,.32)'
      const x = rng() * 64,
        y = rng() * 256
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo(x + 2, y + 15, x + 1, y + 30 + rng() * 90)
      c.stroke()
    }
  })
  timber.color.set(0xab865b)
  timber.map = grain
  timber.bumpMap = grain
  timber.bumpScale = 0.025
  for (const surface of [grass, cityGround, gravel, asphalt]) {
    surface.onBeforeCompile = (shader) => {
      shader.uniforms.paper = paper
      shader.uniforms.wet = wet
      shader.vertexShader =
        'varying vec2 groundXZ;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n groundXZ = (instanceMatrix * vec4(position, 1.)).xz;',
        )
      shader.fragmentShader =
        'varying vec2 groundXZ; uniform float paper; uniform float wet;\n' +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
          float patches = sin(groundXZ.x * .73 + .17 * groundXZ.y) * sin(.09 * groundXZ.y - .24 * groundXZ.x);
          diffuseColor.rgb *= .96 + .12 * patches;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.88, .91, .93), paper);`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, .32 + .14 * patches, wet);`,
          )
    }
  }
  const ground = new District()
  for (let s = -50; s < 1110; s += 5) {
    const y = terrain(s),
      y2 = terrain(s + 5)
    const waterfront = (s >= 80 && s < 110) || (s >= 130 && s < 255) || (s >= 540 && s < 585)
    const surface = s + 5 > chicagoStart && s < boundaries[3] ? cityGround : grass
    for (const [mat, w, x, dy] of [
      [surface, waterfront ? 156.4 : 300, waterfront ? -71.8 : 0, -0.13],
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
    distantCorn = makeCorn(true),
    cornMat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.96 })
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
  canopy.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
       diffuseColor.rgb *= vec3(.90, 1.45, .74);`,
    )
  }
  const treePlane = new T.PlaneGeometry(1, 1)
  const oak = canopy.clone()
  oak.map = textureLoader.load('/drive/oak.webp')
  oak.map.colorSpace = T.SRGBColorSpace
  oak.emissiveMap = oak.map
  oak.emissive.set(0x658441)
  function skyline(
    d: District,
    file: string,
    x: number,
    z: number,
    width: number,
    height: number,
    baseY: number,
  ) {
    const map = textureLoader.load('/drive/' + file)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const material = new T.MeshBasicMaterial({ map, alphaTest: 0.45, fog: true })
    d.put(treePlane, material, x, baseY + height / 2, z, width, height, 1, -Math.PI / 2)
  }
  const auditoriumMap = textureLoader.load('/drive/foellinger.webp')
  auditoriumMap.colorSpace = T.SRGBColorSpace
  auditoriumMap.anisotropy = 8
  const auditorium = new T.MeshStandardMaterial({ map: auditoriumMap, roughness: 0.88 })
  function tree(d: District, x: number, y: number, z: number, h: number) {
    const twist = rng() * Math.PI
    const crown = rng() < 0.64 ? oak : canopy
    for (let i = 0; i < 3; i++)
      d.put(
        treePlane,
        crown,
        x,
        y + h * 0.49,
        z,
        h * (crown === oak ? 1.18 : 0.87),
        h,
        1,
        twist + (i * Math.PI) / 3,
      )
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
    d.put(lampBulb, lampGlass, x - s * 0.9, y + 5.1, z, 0.22, 0.1, 0.16)
  }
  function storefront(d: District, x: number, z: number, side: number, awning: T.Material) {
    const face = x - side * 2.78
    d.block(shopGlass, face, 1.31, z, 0.1, 2.45, 7.5)
    for (const off of [-3.6, -1.62, 0.22, 1.65, 3.6])
      d.block(ivory, face - side * 0.085, 1.31, z + off, 0.12, 2.54, 0.1)
    d.block(ivory, face - side * 0.09, 0.36, z, 0.15, 0.25, 7.48)
    d.block(awning, face - side * 0.36, 2.74, z, 0.82, 0.16, 7.75)
    d.block(awning, face - side * 0.76, 2.6, z, 0.075, 0.21, 7.75)
    d.block(copper, face - side * 0.11, 1.09, z + 0.5, 0.035, 0.32, 0.035)
  }
  function campus(d: District, x: number, z: number, dusk: boolean) {
    const m = dusk ? facadeAt(4) : facadeAt(0)
    building(d, x, 0, z, 12, 5.6, 20, m)
    if (x > 0 && !dusk) {
      d.put(treePlane, auditorium, x - 6.02, 3.07, z, 20, 6.12, 1, -Math.PI / 2)
      d.put(sphere, teal, x + 0.3, 5.48, z, 5.9, 2.95, 6.8)
      d.put(pole, ivory, x + 0.3, 8.5, z, 0.7, 0.42, 0.7)
      d.put(cone, teal, x + 0.3, 8.88, z, 0.85, 0.4, 0.85)
    } else {
      d.put(roof, slate, x, 6.83, z, 13, 2.48, 21)
      for (let i = -2; i <= 2; i++) d.put(pole, ivory, x - 6.68, 2.28, z + i * 1.05, 0.42, 4.5, 0.42)
      d.block(ivory, x - 6.9, 4.55, z, 2.8, 0.42, 6.6)
      d.put(roof, slate, x - 6.9, 5.25, z, 3, 1.1, 6.7)
    }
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
          building(d, xx, 0, zz, 2.3, 13.8, 3, facadeAt(1), stone)
          d.put(roof, slate, xx, 15.4, zz, 2.8, 3.4, 3.5)
          for (let j = 0; j < 10; j++) {
            const t = j / 10,
              t2 = (j + 1) / 10
            const y = 13 - 5.5 * Math.sin(t * Math.PI),
              yn = 13 - 5.5 * Math.sin(t2 * Math.PI)
            const a = z - span * 0.4 + t * span * 0.8,
              b = z - span * 0.4 + t2 * span * 0.8
            d.beam(teal, [xx, y, a], [xx, yn, b], 0.23)
            d.beam(teal, [xx, y, a], [xx, deck, a], 0.085)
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
  const farm = new District(),
    fieldEdge = new District()
  const plots = new Map<number, District>()
  for (const side of [-1, 1]) {
    for (let row = 0; row < 22; row++)
      for (let k = 0; k < 130; k++) {
        const s = -27 + k * 0.52 + rng() * 0.22,
          x = side * (3.48 + row * 0.78 + rng() * 0.18)
        if (s > 25 && (side === 1 ? x < 16 : x > -16)) continue
        const h = 0.79 + rng() * 0.34
        const angle = rng() * 6.28
        if (row >= 8 && (row + k) % 2) continue
        // Roadside leaves keep their folds. Batch deeper rows in short plots so
        // the chase camera can cull whole stretches of field behind the car.
        const near = row < 3
        const id = (side > 0 ? 100 : 0) + (near ? 50 : 0) + Math.floor(k / 24)
        let plot = plots.get(id)
        if (!plot) plots.set(id, (plot = new District()))
        plot.put(near ? corn : distantCorn, cornMat, x, 0, -s, h, h, h, angle)
      }
    for (let z = 22; z - 2.92 >= -farmEnd; z -= 2.9) {
      const x = side * 2.95
      if (side === -1 && Math.abs(z + marks[0]) < 8) continue
      farm.block(timber, x, 0.42, z, 0.115, 0.85, 0.12)
      for (const y of [0.35, 0.68]) farm.block(timber, x, y, z - 1.45, 0.055, 0.077, 2.92)
    }
  }
  for (let z = 27; z >= -farmEnd; z -= 18) {
    const x = -4.25
    farm.put(pole, timber, x, 3.35, z, 0.21, 6.7, 0.21)
    farm.block(timber, x, 6.2, z, 2.3, 0.17, 0.18)
    for (const off of [-0.92, 0, 0.92]) {
      farm.put(pole, ivory, x + off, 6.43, z, 0.1, 0.31, 0.1)
      if (z - 18 < -farmEnd) continue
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
  for (let k = 0; k < 34; k++) {
    const x = (k % 2 ? 1 : -1) * (23 + rng() * 45)
    const z = T.MathUtils.lerp(28, -farmEnd + 5, rng())
    tree(farm, x, 0, z, 3 + rng() * 5)
  }
  addFieldFlowers(fieldEdge)
  // The prairie horizon flanks the fields so the sightline into downtown stays open.
  for (let k = 0; k < 75; k++) {
    const x = (k % 2 ? 1 : -1) * (32 + Math.floor(k / 2) * 2.85)
    tree(farm, x, 0, -farmEnd + 7 + rng() * 14, 3.3 + rng() * 7)
  }
  addRidge(farm.group, -92, -farmEnd + 24, 124, 48, 3.8, 71, 0x64893d)
  addRidge(farm.group, 100, -farmEnd + 25, 136, 50, 6.4, 92, 0x5e9470)
  for (const [id, plot] of plots) farm.group.add(plot.finish(id % 100 >= 50))
  farm.group.add(fieldEdge.finish())
  world.add(farm.finish())
  // Raise the next skyline during the approach to the preceding sign, while it is still on the horizon.
  const revealStarts = marks.map((_, i) => T.MathUtils.lerp(marks[i - 2] ?? 0, marks[i - 1] ?? 0, 0.45))
  function buildDistrict(i: number) {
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
        d.record(box, i === 5 ? whiteTrim : sidewalk)
        if (side === -1 && i < 5 && Math.abs(s - marks[i]) < 12) continue
        if (i === 0 || i === 3) {
          if (side === 1 && Math.abs(s - marks[i]) < 16) continue
          tree(d, x, y, -Math.min(s, end - 5), 4 + rng() * 2)
          if (i === 3) lamp(d, side * 4.8, y, z)
          if (s % 20 > 10) {
            d.put(pole, iron, side * 4.55, y + 2.55, z, 0.075, 5.1, 0.075)
            d.block(navy, side * 4.55, y + 4.23, z + 0.39, 0.045, 1.34, 0.73)
            d.block(vermilion, side * 4.55, y + 3.76, z + 0.39, 0.05, 0.35, 0.73)
            d.block(gold, side * 4.55, y + 4.31, z + 0.39, 0.052, 0.12, 0.73)
          }
        }
        if (i === 1) {
          if (side === 1 && Math.abs(s - marks[i]) < 14) {
            d.block(stone, 6.18, 0.18, z, 0.31, 0.43, 10)
            d.block(iron, 6.19, 1.04, z, 0.08, 0.075, 10)
            for (let rail = 0; rail < 8; rail++)
              d.block(iron, 6.19, 0.72, z - 4.4 + rail * 1.25, 0.05, 0.7, 0.05)
            continue
          }
          const h = 10 + rng() * 18
          building(d, x, y, z, 5.4, h, 8.7, facadeAt(Math.floor(rng() * 3)))
          storefront(d, x, z, side, s % 20 > 10 ? navy : vermilion)
          building(d, x * 2.7, y, z, 6, h * 1.6, 8, facadeAt(2), iron)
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
            building(d, x, y, z, 5.5, 6 + rng() * 5, 8.85, facadeAt(3))
            storefront(d, x, z, side, navy)
            d.block(brick, x, 10, z, 1.3, 2.5, 0.8)
          } else {
            d.block(stone, 6.6, 0.26, z, 0.4, 0.52, 10.05)
            d.block(iron, 6.6, 1.06, z, 0.065, 0.065, 10.05)
            for (let n = 0; n < 10; n++) d.block(iron, 6.6, 0.77, z - 4.5 + n, 0.043, 0.56, 0.043)
            d.block(stone, 6.6, 0.58, z - 4.85, 0.49, 1.16, 0.49)
          }
          lamp(d, side * 4.55, y, z)
        }
        if (i === 4) {
          const m = facadeAt(5 + ((Math.floor(s / 10) + (side > 0 ? 1 : 0)) % 4))
          // Break the row of houses at the overlook so the bay and bridge are visible.
          const overlook = side === 1 && Math.abs(s - marks[4]) < 17
          if (overlook) {
            d.block(stone, 6.44, y / 2 - 2, z, 0.42, y + 4.2, 10.05)
            d.block(ivory, 6.45, y + 0.3, z, 0.52, 0.6, 10.05)
            d.block(teal, 6.45, y + 1.02, z, 0.07, 0.08, 10)
            for (let rail = 0; rail < 8; rail++)
              d.block(teal, 6.45, y + 0.77, z - 4.4 + rail * 1.25, 0.05, 0.52, 0.05)
          }
          for (let k = 0; !overlook && k < 2; k++) {
            const zz = z + k * 4.7,
              xh = x + side * (k * 0.36),
              h = 5.5 + rng() * 2.8
            building(d, xh, y, zz, 5.4, h, 4.5, m)
            d.put(roof, slate, xh, y + h + 0.9, zz, 6, 1.7, 4.9)
            d.put(pole, m, xh - side * 2.7, y + h * 0.55, zz, 2.1, h * 0.65, 2.5)
            d.block(ivory, xh - side * 2.69, y + h * 0.49, zz, 0.09, 0.13, 4.63)
            d.block(ivory, xh - side * 2.69, y + h * 0.97, zz, 0.22, 0.2, 4.74)
            for (const dz of [-1.91, 1.91])
              d.block(ivory, xh - side * 2.73, y + h * 0.53, zz + dz, 0.14, h * 0.87, 0.1)
            d.block(brick, xh + side * 0.94, y + h + 1.26, zz + 0.8, 0.54, 2.1, 0.61)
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
      skyline(d, 'chicago-skyline.webp', 78, -99, 215, 35.45, -0.75)
      d.block(water, 42, -0.88, -95, 74, 0.16, 34)
      bridge(d, 17, -96, false)
      for (let k = 0; k < 13; k++) {
        const z = -55 - k * 7.6,
          x = 42 + 8 * Math.sin(k * 2.7),
          h = 15 + 18 * rng()
        if (Math.abs(z + 95) < 25) continue
        building(d, x, 0, z, 7.7, h, 7.3, facadeAt(k % 3), stone)
        if (k % 2 === 0) building(d, x, h, z, 5.5, 4.3, 5.3, facadeAt(2), iron)
      }
      // Stepped Chicago skyscraper with twin antenna masts and a passing L train.
      for (let k = 0; k < 3; k++) {
        const x = 37 + k * 3.6,
          h = 32 + k * 6.8
        building(d, x, 0, -83, 4, h, 7, facadeAt(2), iron)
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
      skyline(d, 'london-skyline.webp', 82, -189, 210, 21.82, -0.2)
      d.block(water, 26, -0.055, -193, 38, 0.14, 122)
      bridge(d, 20, -188, true)
      for (let k = 0; k < 15; k++) {
        const z = -130 - k * 8.4,
          x = 48 + (k % 3) * 1.7,
          h = 5 + rng() * 6
        if (Math.abs(z + 191) < 23) continue
        building(d, x, 0, z, 7, h, 8.1, facadeAt(k % 3 === 0 ? 1 : 3))
        d.put(roof, slate, x, h + 1, z, 7.6, 2.2, 8.6)
        for (const dz of [-2.7, 2.7]) d.block(brick, x, h + 1.18, z + dz, 0.63, 2.5, 0.64)
      }
      for (const side of [-1, 1]) {
        d.block(teal, 20 + 2 * side, 6.85, -188, 0.12, 0.39, 39)
        for (let n = 0; n < 16; n++)
          d.beam(teal, [20 + 2 * side, 6.5, -207 + n * 2.4], [20 + 2 * side, 7.35, -205.8 + n * 2.4], 0.1)
      }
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
        for (const h of [1.45, 2.85]) d.block(facadeAt(2), -4.935, h, -207.6 + k, 0.03, 0.77, 0.74)
    }
    if (i === 3) {
      // A lit campanile, faculty buildings and rows of elms define the evening quad.
      const clock = canvasMap(128, 128, (c) => {
        c.fillStyle = '#eac78d'
        c.fillRect(0, 0, 128, 128)
        c.translate(64, 64)
        c.strokeStyle = '#433629'
        c.lineWidth = 4
        c.beginPath()
        c.arc(0, 0, 55, 0, Math.PI * 2)
        c.stroke()
        for (let n = 0; n < 12; n++) {
          c.fillStyle = '#433629'
          c.fillRect(-2, -49, 4, 8)
          c.rotate(Math.PI / 6)
        }
        c.lineWidth = 5
        c.beginPath()
        c.moveTo(-21, -12)
        c.lineTo(0, 0)
        c.lineTo(5, -37)
        c.stroke()
      })
      const dial = new T.MeshStandardMaterial({
        map: clock,
        emissiveMap: clock,
        emissive: 0xffc37c,
        emissiveIntensity: 0.45,
      })
      building(d, 26, 0, -320, 4.8, 17.4, 4.8, facadeAt(4))
      d.block(stone, 26, 17.78, -320, 5.2, 0.65, 5.2)
      d.block(dial, 26, 15.12, -320, 4.84, 2.8, 3.1)
      d.put(roof, teal, 26, 20.2, -320, 5.3, 4.3, 5.3)
      for (let k = 0; k < 18; k++) tree(d, 18 + rng() * 13, 0, -270 - k * 7.5, 4 + rng() * 4)
      campus(d, 19, -343, true)
      for (let k = 0; k < 6; k++) {
        const s = 311 + k * 14
        building(d, -13, 0, -s, 8, 7 + (k % 3) * 2, 11, facadeAt(4))
      }
      for (let k = 0; k < 8; k++) {
        const z = -335 - k * 1.1
        for (const dz of [-0.42, 0.42])
          d.put(newWheel, iron, 4.4, 0.35, z + dz, 0.64, 0.64, 0.64, Math.PI / 2)
        d.beam(copper, [4.4, 0.35, z - 0.42], [4.4, 0.86, z], 0.06)
      }
    }
    if (i === 4) {
      d.block(water, 54, -3.9, -562, 98, 0.18, 95)
      skyline(d, 'marin-headlands.webp', 88, -572, 210, 32.5, -4.1)

      const red = solid(0xd74b26, 0.56, 0.3)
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
    g.visible = false
    world.add(g)
    districts.push(g)
  }
  buildDistrict(0)
  // Stage only the upcoming skyline while the current district is visible.
  let pendingBuild = 0
  function prepareDistrict(distance: number) {
    const i = districts.length
    if (i === stops.length + 1) return
    if (distance > revealStarts[i]) {
      buildDistrict(i)
    } else if (!pendingBuild && distance + 18 >= revealStarts[i]) {
      pendingBuild = window.setTimeout(() => {
        pendingBuild = 0
        if (districts.length === i) buildDistrict(i)
      }, 0)
    }
  }
  let narrowSigns = initialNarrow
  const posts = solid(0x858d83, 0.5, 0.45),
    signs: T.Mesh<T.BoxGeometry, T.MeshStandardMaterial>[] = [],
    compactSigns: boolean[] = []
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
    compactSigns.push(false)
    const board = new T.Mesh(
      new T.BoxGeometry(w, h, 0.12),
      new T.MeshStandardMaterial({
        roughness: 0.87,
        emissive: 0xffffff,
        emissiveIntensity: end ? 0.1 : 0.35,
      }),
    )
    board.position.y = (end ? 1.25 : 1.78) + h / 2
    board.castShadow = true
    group.add(board)
    signs.push(board)
    world.add(group)
  }
  function fitSign(board: (typeof signs)[number], i: number) {
    const compact = narrowSigns && i < stops.length
    if (board.material.map && compactSigns[i] === compact) return
    board.material.map?.dispose()
    board.material.map = signTexture(i, compact)
    board.material.emissiveMap = board.material.map
    board.material.needsUpdate = true
    board.scale.set(compact ? 0.6 : 1, compact ? 1.1 : 1, 1)
    compactSigns[i] = compact
  }
  function resize(narrow: boolean) {
    narrowSigns = narrow
  }
  function arrival(distance: number, district: number) {
    // Leave room for the car to roll past the preceding sign during its ten-second pause.
    return T.MathUtils.smoothstep(distance, marks[district - 1] + 4, boundaries[district])
  }
  function update(distance: number, clock: number) {
    prepareDistrict(distance)
    breeze.value = clock
    const londonArrival = arrival(distance, 2)
    const campusArrival = arrival(distance, 3)
    const coastArrival = arrival(distance, 4)
    const white = arrival(distance, 5)
    const london = londonArrival * (1 - campusArrival)
    const dusk = campusArrival * (1 - coastArrival)
    const coast = coastArrival * (1 - white)
    paper.value = white
    wet.value = london
    farm.group.visible = distance < chicagoStart
    districts.forEach((g, i) => {
      const height = i === 0 ? 1 : T.MathUtils.smoothstep(distance, revealStarts[i], marks[i - 1])
      g.visible = height > 0 && distance < boundaries[i + 1] + 38
      if (g.visible) g.scale.y = Math.max(0.003, height)
    })
    for (let i = 0; i < signs.length; i++) {
      const remaining = Math.abs(distance - (i === 5 ? marks[5] + 88 : marks[i]))
      if (remaining < 120) fitSign(signs[i], i)
      signs[i].parent!.visible = remaining < 100
    }
    return { london, dusk, coast, white, district: boundaries.findIndex((start) => distance < start) }
  }
  return { world, update, resize, dispose: () => clearTimeout(pendingBuild) }
}
const lampBulb = new T.SphereGeometry(1, 8, 5)
const newWheel = new T.TorusGeometry(0.48, 0.052, 6, 18)
function silverMaterial() {
  return solid(0xaca99b, 0.39, 0.64)
}
