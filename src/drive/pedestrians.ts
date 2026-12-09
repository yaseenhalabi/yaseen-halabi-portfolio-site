import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { box, seeded } from './geometry'

const oval = new T.SphereGeometry(1, 8, 6)
const detail = new T.SphereGeometry(1, 6, 4)
const tube = new T.CylinderGeometry(1, 1, 1, 8)
const coat = new T.CylinderGeometry(0.82, 1, 1, 10)
const umbrella = new T.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2)
const shoes = 0x372f32
type Point = [number, number, number]

// Each template is one mesh. The limb channel specifies a hip, knee or shoulder
// pivot so that an entire sidewalk shares one draw call per outfit.
function pedestrianGeometry(city: number, variant: number) {
  const parts: T.BufferGeometry[] = []
  const skin = [0xbe8566, 0xf0c09c, 0x965e47][variant]
  const hair = [0x332929, 0x724837, 0x241f22][variant]
  const student = city === 0 || city === 3
  const jacket = [
    [0xe46d32, 0x43578a, 0x4b8581],
    [0x476276, 0xa55444, 0x64764b],
    [0xc89e72, 0x40546e, 0x687967],
    [0x425583, 0xd78a43, 0x827196],
    [0x30675e, 0x786390, 0x43677c],
  ][city][variant]
  const pants = [0x354358, 0x454045, 0x343d39][variant]
  const accessory = [0xca9a56, 0x458682, 0xc36447][variant]
  const temp = new T.Object3D()
  function part(g: T.BufferGeometry, p: Point, scale: Point, color: number, limb = 0, pitch = 0, tilt = 0) {
    temp.position.set(...p)
    temp.scale.set(...scale)
    temp.rotation.set(pitch, 0, tilt)
    temp.updateMatrix()
    const geom = g.clone().applyMatrix4(temp.matrix)
    geom.deleteAttribute('uv')
    const count = geom.getAttribute('position').count
    const tint = new T.Color(color)
    const colors = new Float32Array(3 * count)
    for (let i = 0; i < count; i++) tint.toArray(colors, 3 * i)
    geom.setAttribute('color', new T.BufferAttribute(colors, 3))
    geom.setAttribute('limb', new T.BufferAttribute(new Float32Array(count).fill(limb), 1))
    parts.push(geom)
  }
  for (const side of [-1, 1]) {
    const limb = side < 0 ? 1 : 2
    const x = side * 0.094
    part(tube, [x, 0.635, 0], [0.086, 0.41, 0.099], pants, limb)
    part(detail, [x, 0.435, 0], [0.082, 0.093, 0.09], pants, limb + 2)
    part(coat, [x, 0.248, -0.006], [0.07, 0.37, 0.075], pants, limb + 2)
    part(detail, [x, 0.072, 0.045], [0.083, 0.068, 0.147], shoes, limb + 2)
    part(box, [x, 0.023, 0.049], [0.15, 0.034, 0.226], 0xc9c0ae, limb + 2)
  }
  part(oval, [0, 0.842, 0], [0.194, 0.148, 0.131], pants)
  part(coat, [0, city === 2 ? 1.025 : 1.078, 0], [0.215, city === 2 ? 0.545 : 0.449, 0.15], jacket)
  part(oval, [0, 1.285, -0.003], [0.224, 0.115, 0.146], jacket)
  part(tube, [0, 1.405, 0.004], [0.072, 0.125, 0.069], skin)
  part(oval, [0, 1.55, 0.009], [0.133, 0.164, 0.126], skin)
  part(oval, [0, 1.637, -0.009], [0.139, 0.106, 0.133], hair)
  part(oval, [0, 1.57, -0.059], [0.131, 0.119, 0.085], hair)
  part(detail, [0, 1.536, 0.13], [0.035, 0.042, 0.034], skin)
  for (const side of [-1, 1]) {
    part(detail, [side * 0.133, 1.54, 0.001], [0.026, 0.048, 0.029], skin)
    part(detail, [side * 0.051, 1.578, 0.123], [0.015, 0.01, 0.008], 0x382e2d)
  }
  if (variant === 1) part(detail, [0, 1.522, -0.135], [0.069, 0.099, 0.071], hair)
  if (variant === 2) {
    part(oval, [0, 1.665, 0], [0.147, 0.103, 0.139], jacket)
    part(oval, [0, 1.64, 0.097], [0.122, 0.021, 0.115], jacket)
  }
  // Loaded arms stay bent against the carried object. The free arm counter-swings.
  for (const side of [-1, 1]) {
    const carrying = side === 1 && (city === 4 || city === 2 || variant === 0)
    const limb = carrying ? 0 : side < 0 ? 5 : 6
    const x = side * 0.225
    part(oval, [x, 1.19, 0.012], [0.081, 0.18, 0.084], jacket, limb, -0.08, side * 0.1)
    part(
      oval,
      [x + side * 0.008, carrying ? 1.067 : 0.954, carrying ? 0.101 : 0.045],
      [0.061, carrying ? 0.143 : 0.14, 0.064],
      jacket,
      limb,
      carrying ? -1.25 : -0.18,
    )
    part(detail, [x, carrying ? 1.024 : 0.823, carrying ? 0.215 : 0.074], [0.052, 0.064, 0.049], skin, limb)
  }
  if (student) {
    part(oval, [0, 1.107, -0.153], [0.169, 0.239, 0.129], accessory)
    part(box, [0, 1.034, -0.245], [0.232, 0.135, 0.077], accessory)
    for (const side of [-1, 1])
      part(box, [side * 0.137, 1.212, 0.108], [0.045, 0.281, 0.025], accessory, 0, -0.13, side * -0.14)
    if (variant === 0) {
      part(box, [0.201, 1.075, 0.156], [0.077, 0.264, 0.197], 0xf3ddad, 0, -0.1)
      part(box, [0.247, 1.075, 0.156], [0.018, 0.272, 0.211], 0x364c79, 0, -0.1)
    }
  } else if (city === 4) {
    // Closed aluminum laptop under the arm, with a dark hinge and a sticker.
    part(box, [0.213, 1.111, 0.116], [0.045, 0.31, 0.406], 0x333e4c, 0, -0.12)
    part(box, [0.239, 1.113, 0.117], [0.014, 0.305, 0.395], 0xc6d1d7, 0, -0.12)
    part(detail, [0.249, 1.11, 0.1], [0.006, 0.036, 0.037], 0x398995)
    part(box, [0.249, 1.18, 0.22], [0.006, 0.035, 0.054], accessory, 0, -0.16)
  } else if (city === 2 && variant !== 1) {
    part(tube, [0.226, 1.552, 0.203], [0.012, 1.09, 0.012], 0x46424a)
    part(umbrella, [0.226, 2.073, 0.203], [0.47, 0.177, 0.47], variant === 0 ? 0x963d47 : 0x314d66)
    part(detail, [0.226, 2.25, 0.203], [0.018, 0.029, 0.018], shoes)
  } else if (variant === 0 || city === 2) {
    part(tube, [0.222, 1.1, 0.235], [0.049, 0.143, 0.049], 0xe1cbad)
    part(tube, [0.222, 1.178, 0.235], [0.054, 0.018, 0.054], shoes)
  } else if (variant === 1) {
    part(box, [-0.241, 0.656, 0.078], [0.125, 0.269, 0.226], accessory, 5)
    for (const dz of [-0.061, 0.061])
      part(box, [-0.241, 0.8, 0.078 + dz], [0.021, 0.115, 0.025], accessory, 5)
  }
  return mergeGeometries(parts)!
}

function gait(material: T.MeshStandardMaterial | T.MeshDepthMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      attribute float limb;
      attribute vec3 walkMotion;
      vec2 turnLimb(vec2 yz, float angle) {
        float c = cos(angle), s = sin(angle);
        return mat2(c,s,-s,c) * yz;
      }`,
    )
    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `
      #include <beginnormal_vertex>
      float phase = walkMotion.x + (mod(limb,2.) < .5 ? 3.141593 : 0.);
      float swing = sin(phase);
      bool leg = limb > .5 && limb < 4.5;
      float hip = leg ? .47 * swing : 0.;
      float knee = limb > 2.5 && leg ? .65 * max(0., -cos(phase)) : 0.;
      float arm = limb > 4.5 ? -.44 * swing : 0.;
      objectNormal.yz = turnLimb(objectNormal.yz, hip + knee + arm);`,
    )
    // The depth pass may omit normal chunks, so position animation is self-contained.
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float stepPhase = walkMotion.x + (mod(limb,2.) < .5 ? 3.141593 : 0.);
      float stride = sin(stepPhase);
      if (limb > .5 && limb < 4.5) {
        if (limb > 2.5) transformed.yz = vec2(.435,0.) + turnLimb(transformed.yz - vec2(.435,0.), .65 * max(0.,-cos(stepPhase)));
        transformed.yz = vec2(.83,0.) + turnLimb(transformed.yz - vec2(.83,0.), .47 * stride);
      } else if (limb > 4.5) {
        transformed.yz = vec2(1.29,0.) + turnLimb(transformed.yz - vec2(1.29,0.), -.44 * stride);
      }
      transformed.y -= .80 * (1. - cos(.47 * sin(walkMotion.x)));
      transformed.y += dot(walkMotion.yz, transformed.xz) * (1. - smoothstep(.10,.80,transformed.y));`,
    )
  }
}

export function createPedestrians(
  city: number,
  begin: number,
  end: number,
  sign: number,
  sidewalk: (s: number) => number,
) {
  const group = new T.Group()
  group.name = 'Sidewalk pedestrians'
  const rng = seeded(7183 + city)
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 })
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
  gait(material)
  gait(depth)
  type Walker = { start: number; length: number; x: number; offset: number; speed: number; scale: number }
  const outfits: Walker[][] = [[], [], []]
  for (const side of [-1, 1]) {
    // Leave the near sidewalk open where the camera crosses it to read the sign.
    const spans =
      side < 0
        ? [
            [begin + 1, sign - 8],
            [sign + 8, end - 1],
          ]
        : [[begin + 1, end - 1]]
    for (const [from, to] of spans) {
      const blocks = Math.max(1, Math.round((to - from) / 29))
      const block = (to - from) / blocks
      if (block < 5) continue
      for (let k = 0; k < blocks; k++) {
        const length = block - 2,
          circuit = 2 * length + 2 * Math.PI * 0.34
        const count = Math.max(1, Math.round(circuit / (city === 1 ? 9 : 12)))
        const speed = 1.03 + rng() * 0.37,
          offset = rng() * circuit,
          first = Math.floor(rng() * 3)
        for (let n = 0; n < count; n++)
          outfits[(first + n) % 3].push({
            start: from + k * block + 1,
            length,
            x: side < 0 ? -4.08 : 4.54,
            speed,
            offset: (offset + (circuit * n) / count) % circuit,
            scale: 0.9 + rng() * 0.18,
          })
      }
    }
  }
  const batches = outfits.map((walkers, variant) => {
    const geo = pedestrianGeometry(city, variant)
    const motion = new T.InstancedBufferAttribute(new Float32Array(walkers.length * 3), 3).setUsage(
      T.DynamicDrawUsage,
    )
    geo.setAttribute('walkMotion', motion)
    const mesh = new T.InstancedMesh(geo, material, walkers.length)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.customDepthMaterial = depth
    mesh.frustumCulled = false // The update below submits only walkers around the car.
    group.add(mesh)
    return { walkers, mesh, motion }
  })
  const dummy = new T.Object3D()
  function update(distance: number, time: number) {
    for (const { walkers, mesh, motion } of batches) {
      let count = 0
      for (const w of walkers) {
        if (w.start > distance + 108 || w.start + w.length < distance - 25) continue
        const radius = 0.34,
          bend = Math.PI * radius,
          half = w.length + bend
        const travel = w.offset + time * w.speed
        const t = travel % (2 * half),
          returning = t >= half,
          along = t % half
        const angle = Math.max(0, along - w.length) / radius
        const offset = Math.min(along, w.length) + radius * Math.sin(angle)
        const s = w.start + (returning ? w.length - offset : offset)
        if (s - distance >= 106 || s - distance < -25) continue
        const yaw = (returning ? 0 : -Math.PI) + angle
        const grade = (sidewalk(s + 0.1) - sidewalk(s - 0.1)) / 0.2
        dummy.position.set(w.x + (returning ? -radius : radius) * Math.cos(angle), sidewalk(s), -s)
        dummy.rotation.y = yaw
        dummy.scale.setScalar(w.scale * (1 - T.MathUtils.smoothstep(s - distance, 88, 106)))
        dummy.updateMatrix()
        mesh.setMatrixAt(count, dummy.matrix)
        motion.setXYZ(
          count++,
          (travel * 2 * Math.PI) / (1.43 * w.scale),
          grade * Math.sin(yaw),
          -grade * Math.cos(yaw),
        )
      }
      mesh.count = count
      mesh.visible = count > 0
      mesh.instanceMatrix.needsUpdate = motion.needsUpdate = true
    }
  }
  return { group, update, dispose: () => depth.dispose() }
}
