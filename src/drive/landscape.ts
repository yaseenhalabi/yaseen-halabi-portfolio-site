import * as T from 'three'
import { canvasMap, seeded } from './geometry'
import { District } from './district'

// One wind-bent clump per instance. Set the light along each blade and down into
// the crown so dense planting retains its depth even outside the shadow frustum.
export function addFieldFlowers(d: District, end: number) {
  const rng = seeded(413)
  const positions: number[] = [],
    colors: number[] = []
  function triangle(a: number[], b: number[], c: number[], shades: number[]) {
    positions.push(...a, ...b, ...c)
    for (const shade of shades) {
      const color = new T.Color(shade)
      colors.push(color.r, color.g, color.b)
    }
  }
  for (let i = 0; i < 12; i++) {
    const angle = rng() * Math.PI * 2
    const x = (rng() - 0.5) * 0.22,
      z = (rng() - 0.5) * 0.22
    const h = 0.18 + rng() * 0.28
    triangle(
      [x - 0.012, 0, z],
      [x + 0.012, 0, z],
      [x + 0.18 * Math.sin(angle), h, z + 0.18 * Math.cos(angle)],
      [0x365521, 0x49772a, 0xabc64f],
    )
  }
  const greens = positions.length
  const y = 0.42
  triangle([-0.008, 0, 0], [0.008, 0, 0], [0.016, y, 0], [0x355b23, 0x5b842d, 0x8aa139])
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9
    triangle(
      [0, y, 0],
      [Math.cos(a - 0.35) * 0.055, y - 0.015, Math.sin(a - 0.35) * 0.055],
      [Math.cos(a + 0.35) * 0.068, y - 0.029, Math.sin(a + 0.35) * 0.068],
      [0xe7a624, 0xffdd46, 0xffc425],
    )
  }
  triangle([-0.014, y, 0], [0.015, y, 0], [0, y + 0.021, 0.004], [0x90501c, 0xa7601b, 0xad6721])
  const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.95 })
  function clump(length: number) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions.slice(0, length), 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors.slice(0, length), 3))
    geo.computeVertexNormals()
    return geo
  }
  const grass = clump(greens),
    bloom = clump(positions.length)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 1850; k++) {
      const z = 24 - rng() * 80,
        x = side * (2.87 + rng() * 0.55)
      if (-z >= end - .3) continue
      const h = 0.55 + rng() * 0.62
      const flowering = Math.sin(z * 0.39 + side) + rng() * 0.9 > 0.8
      d.put(flowering ? bloom : grass, material, x, -0.065, z, h, h, h, rng() * 6.28)
    }
  }
}

// Low, overlapping silhouettes close the horizon beyond each landscape.
export function addRidge(
  parent: T.Group,
  x: number,
  z: number,
  width: number,
  depth: number,
  height: number,
  seed: number,
  tint: number,
) {
  const geo = new T.PlaneGeometry(width, depth, 44, 16)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.getAttribute('position'),
    colors: number[] = []
  const shade = new T.Color(tint),
    rng = seeded(seed)
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / width + 0.5,
      v = pos.getZ(i) / depth + 0.5
    const envelope = Math.sin(Math.PI * u) ** 0.7 * Math.sin(Math.PI * v) ** 1.3
    const ripples =
      0.56 +
      0.19 * Math.sin(15 * u + seed + 3 * v) +
      0.15 * Math.sin(33 * u - 7 * v + seed * 0.6) +
      0.06 * Math.sin(50 * u + 12 * v)
    pos.setY(i, Math.max(0, envelope) * height * ripples - 0.42)
    const c = shade.clone().multiplyScalar(0.85 + 0.14 * Math.sin(u * 32 + 3 * v) + rng() * 0.13)
    colors.push(c.r, c.g, c.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const ridge = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))
  ridge.position.set(x, 0, z)
  parent.add(ridge)
}

export function paving() {
  const rng = seeded(512)
  const map = canvasMap(256, 512, (c) => {
    c.fillStyle = '#a7a7a0'
    c.fillRect(0, 0, 256, 512)
    for (let y = 0; y < 512; y += 64)
      for (let col = -1; col < 4; col++) {
        const x = col * 96 + (y % 128 === 0 ? 48 : 0),
          variation = Math.round(rng() * 18)
        c.fillStyle = 'rgb(' + [175 + variation, 174 + variation, 163 + variation].join(',') + ')'
        c.fillRect(x + 1, y + 1, 94, 62)
        c.fillStyle = 'rgba(248,242,221,.4)'
        c.fillRect(x + 1, y + 1, 94, 1)
      }
    for (let i = 0; i < 10000; i++) {
      c.fillStyle = rng() > 0.5 ? 'rgba(255,255,246,.12)' : 'rgba(45,46,37,.13)'
      c.fillRect(rng() * 256, rng() * 512, 1, 1)
    }
  })
  return new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.016, roughness: 0.94 })
}

export function riverWater(clock: { value: number }) {
  const material = new T.MeshPhysicalMaterial({
    color: 0x258d9c,
    roughness: 0.21,
    metalness: 0.34,
    clearcoat: 0.55,
    clearcoatRoughness: 0.17,
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.riverTime = clock
    shader.vertexShader =
      'varying vec2 riverXZ;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n riverXZ = (instanceMatrix * vec4(position, 1.)).xz;',
      )
    shader.fragmentShader =
      'uniform float riverTime; varying vec2 riverXZ;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
       float a = dot(riverXZ, vec2(1.8, 3.4)) + riverTime * 1.9;
       float b = dot(riverXZ, vec2(-3.2, 5.1)) - riverTime * 1.5;
       vec3 ripple = vec3(.09 * cos(a) + .045 * sin(b), 1., .14 * cos(a) + .09 * cos(b));
       normal = normalize(mat3(viewMatrix) * ripple);`,
      )
  }
  return material
}
