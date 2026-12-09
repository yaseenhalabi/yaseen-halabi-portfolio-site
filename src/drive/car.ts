import * as T from 'three'
import { bar, box, canvasMap, piece, polygon, solid, sphere } from './geometry'
import type { Journey } from './journey'
import faceData from './driver-face.json'

export function createCar() {
  const car = new T.Group(),
    wheels: T.Object3D[] = []
  const paint = new T.MeshPhysicalMaterial({
    color: 0xe8561c,
    metalness: 0.66,
    roughness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.14,
    side: T.DoubleSide,
  })
  const silver = solid(0xb3b8b5, 0.23, 0.85),
    black = solid(0x181b1a, 0.4, 0.12),
    tire = solid(0x171818, 0.94),
    skin = solid(0xc98e73, 0.87),
    cloth = solid(0x28343a, 0.95)
  const glass = new T.MeshPhysicalMaterial({
    color: 0x8da7ab,
    metalness: 0.25,
    roughness: 0.12,
    transparent: true,
    opacity: 0.33,
    side: T.DoubleSide,
    depthWrite: false,
  })
  const darkGlass = glass.clone()
  darkGlass.opacity = 0.76
  const addBox = (m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) =>
    piece(car, box, m, x, y, z, w, h, d)
  // Continuous cross sections widen at each axle. The lower sill rises around
  // each wheel, leaving a real arch in the coachwork.
  const verts: number[] = [],
    indices: number[] = []
  const sections = [
    [-2.27, 0.77, 0.55],
    [-2.12, 0.87, 0.64],
    [-1.68, 0.96, 0.72],
    [-1.32, 1, 0.77],
    [-0.85, 0.94, 0.78],
    [-0.55, 0.93, 0.81],
    [0.2, 0.935, 0.83],
    [0.76, 0.96, 0.86],
    [1.31, 1, 0.89],
    [1.68, 0.985, 0.85],
    [2.04, 0.955, 0.8],
    [2.19, 0.9, 0.74],
  ]
  for (let n = 0; n < 94; n++) {
    const z = -2.27 + (4.46 * n) / 93
    const upper = Math.max(
      1,
      sections.findIndex((s) => s[0] >= z - 1e-6),
    )
    const a = sections[upper - 1],
      b = sections[upper]
    const t = T.MathUtils.clamp((z - a[0]) / (b[0] - a[0]), 0, 1)
    const width = T.MathUtils.lerp(a[1], b[1], t),
      top = T.MathUtils.lerp(a[2], b[2], t)
    const axle = Math.min(Math.abs(z - 1.32), Math.abs(z + 1.32))
    const arch = axle < 0.41 ? 0.355 + Math.sqrt(0.41 ** 2 - axle ** 2) : 0.245
    const ring = [
      [0, top - 0.01],
      [0.72, top],
      [0.91, top + 0.025],
      [0.985, top - 0.01],
      [1, Math.max(arch, top - 0.11)],
      [0.97, arch],
      [0.81, arch - 0.018],
      [0.76, 0.22],
      [-0.76, 0.22],
      [-0.81, arch - 0.018],
      [-0.97, arch],
      [-1, Math.max(arch, top - 0.11)],
      [-0.985, top - 0.01],
      [-0.91, top + 0.025],
      [-0.72, top],
    ]
    ring.forEach(([x, y], k) => {
      verts.push(x * width, y, z)
      if (n && !(z > -0.91 && z < 1.15 && (k === 0 || k === 1 || k === 13 || k === 14))) {
        const i = (n - 1) * ring.length + k,
          j = (n - 1) * ring.length + ((k + 1) % ring.length)
        indices.push(i, j, j + ring.length, i, j + ring.length, i + ring.length)
      }
    })
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  car.add(new T.Mesh(geo, paint))
  addBox(paint, 0, 0.52, -2.24, 1.53, 0.15, 0.07)
  addBox(black, 0, 0.48, 2.13, 1.77, 0.4, 0.1)
  addBox(paint, 0, 0.7, 2.14, 1.8, 0.15, 0.1)
  addBox(silver, 0, 0.37, 2.19, 1.84, 0.065, 0.09)
  addBox(black, 0, 0.315, -2.2, 1.79, 0.08, 0.19)
  const rear = solid(0xa0090a, 0.25, 0.2)
  rear.emissive.set(0x690200)
  for (const side of [-1, 1]) {
    addBox(black, side * 0.6, 0.615, 2.195, 0.62, 0.19, 0.035)
    for (let i = 0; i < 7; i++) addBox(rear, side * (0.354 + i * 0.08), 0.63, 2.222, 0.07, 0.095, 0.019)
    addBox(silver, side * 0.61, 0.545, -2.28, 0.45, 0.11, 0.022)
    const lamp = solid(0xffeac0, 0.18)
    lamp.emissive.set(0xd5b782)
    addBox(lamp, side * 0.61, 0.55, -2.297, 0.4, 0.071, 0.012)
    addBox(black, side * 0.935, 0.258, 0, 0.075, 0.075, 1.8)
    addBox(silver, side * 0.948, 0.748, 0.28, 0.023, 0.03, 0.16)
    const mirror = piece(car, sphere, paint, side * 1.035, 0.885, -0.58, 0.124, 0.073, 0.115)
    mirror.rotation.z = side * 0.12
    bar(car, [side * 0.87, 0.81, -0.56], [side * 1.01, 0.86, -0.56], 0.023, black)
    for (const z of [-1.32, 1.32]) {
      const wheel = new T.Group()
      wheel.position.set(side * 0.9, 0.355, z)
      car.add(wheel)
      wheels.push(wheel)
      const rubber = piece(wheel, new T.CylinderGeometry(0.355, 0.355, 0.215, 48), tire, 0, 0, 0)
      rubber.rotation.z = Math.PI / 2
      const rim = piece(wheel, new T.CylinderGeometry(0.253, 0.253, 0.219, 48), silver, 0, 0, 0)
      rim.rotation.z = Math.PI / 2
      const hub = piece(wheel, new T.CylinderGeometry(0.217, 0.217, 0.222, 40), black, 0, 0, 0)
      hub.rotation.z = Math.PI / 2
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5
        const spoke = piece(
          wheel,
          box,
          silver,
          side * 0.117,
          Math.cos(ang) * 0.137,
          Math.sin(ang) * 0.137,
          0.018,
          0.166,
          0.035,
        )
        spoke.rotation.x = ang + 0.15
      }
      piece(wheel, sphere, silver, side * 0.125, 0, 0, 0.037, 0.083, 0.083)
    }
  }
  // Panel gaps, rear valance grille and the deck lip break up the painted surfaces.
  for (const side of [-1, 1]) {
    for (const z of [-0.71, 0.62])
      bar(car, [side * 0.937, 0.735, z], [side * 0.932, 0.331, z + 0.065], 0.0075, black)
    bar(car, [side * 0.93, 0.336, -0.647], [side * 0.93, 0.336, 0.685], 0.006, black)
    for (let i = 0; i < 4; i++) addBox(black, side * 0.945, 0.54 + i * 0.035, 0.83, 0.012, 0.014, 0.21)
  }
  addBox(paint, 0, 0.785, 2.055, 1.89, 0.058, 0.13)
  for (let i = 0; i < 19; i++) addBox(silver, (i - 9) * 0.081, 0.416, 2.186, 0.032, 0.019, 0.016)
  addBox(black, 0, 0.4, 0.09, 1.7, 0.07, 1.96)
  addBox(black, 0, 0.66, 0.83, 1.66, 0.36, 0.29)
  for (const side of [-1, 1]) addBox(black, side * 0.847, 0.626, 0.05, 0.078, 0.356, 1.8)
  const plate = canvasMap(384, 160, (c) => {
    c.fillStyle = '#e3ded0'
    c.fillRect(0, 0, 384, 160)
    c.fillStyle = '#824737'
    c.font = 'italic 25px Georgia'
    c.textAlign = 'center'
    c.fillText('Illinois', 192, 35)
    c.fillStyle = '#142c3d'
    c.font = 'bold 84px sans-serif'
    c.fillText('YASEEN', 192, 123)
  })
  const plateMat = new T.MeshBasicMaterial({ map: plate })
  piece(car, new T.PlaneGeometry(0.43, 0.18), plateMat, 0, 0.53, 2.224)
  for (const side of [-1, 1]) bar(car, [side * 0.62, 0.275, 1.99], [side * 0.62, 0.275, 2.26], 0.077, black)
  // Cabin surfaces have independent glass, so the driver's pane can retract.
  const lower = (s: number, z: number) => [s * 0.89, 0.81, z],
    roof = (s: number, z: number) => [s * 0.675, 1.388, z]
  const frontZ = -0.91,
    rearZ = 1.16
  polygon(car, [lower(-1, frontZ), lower(1, frontZ), roof(1, -0.32), roof(-1, -0.32)], glass)
  polygon(car, [roof(-1, 0.48), roof(1, 0.48), lower(1, rearZ), lower(-1, rearZ)], darkGlass)
  polygon(car, [roof(-1, -0.34), roof(1, -0.34), roof(1, 0.53), roof(-1, 0.53)], paint)
  const windows: T.Mesh[] = []
  for (const s of [-1, 1]) {
    const pts = [lower(s, frontZ), roof(s, -0.32), roof(s, 0.38), lower(s, 0.54)]
    const pane = polygon(car, pts, glass)
    if (s === -1) windows.push(pane)
    for (const [a, b] of [
      [pts[0], pts[1]],
      [pts[1], pts[2]],
      [pts[2], pts[3]],
    ])
      bar(car, a, b, 0.028, black)
    polygon(car, [roof(s, 0.4), roof(s, 0.51), lower(s, rearZ), lower(s, 0.55)], paint)
    bar(car, pts[0], pts[3], 0.022, silver)
    bar(car, roof(s, -0.34), roof(s, 0.53), 0.027, paint)
    piece(car, sphere, black, s * 0.43, 0.68, 0.32, 0.29, 0.34, 0.16)
    piece(car, sphere, black, s * 0.43, 0.93, 0.36, 0.19, 0.12, 0.105)
  }
  for (let i = 0; i < 6; i++) addBox(black, 0, 0.873 - i * 0.003, 1.18 + i * 0.105, 1.39, 0.018, 0.05)
  addBox(black, 0, 0.755, -0.69, 1.55, 0.14, 0.34)
  const steering = piece(car, new T.TorusGeometry(0.162, 0.016, 12, 36), black, -0.43, 0.84, -0.44)
  steering.rotation.x = -0.59
  const driver = new T.Group()
  car.add(driver)
  const torso = piece(driver, sphere, cloth, 0, -0.208, 0.025, 0.194, 0.223, 0.12)
  torso.rotation.x = 0.09
  piece(driver, sphere, skin, 0, -0.018, 0.005, 0.057, 0.088, 0.057)
  const head = new T.Group()
  driver.add(head)
  const faceGeo = new T.BufferGeometry()
  faceGeo.setAttribute('position', new T.Float32BufferAttribute(faceData.position, 3))
  faceGeo.setAttribute('uv', new T.Float32BufferAttribute(faceData.uv, 2))
  faceGeo.setIndex(faceData.triangles)
  faceGeo.computeVertexNormals()
  const faceMap = new T.TextureLoader().load('/drive/driver-face.webp')
  faceMap.colorSpace = T.SRGBColorSpace
  const face = new T.MeshStandardMaterial({
    map: faceMap,
    emissiveMap: faceMap,
    emissive: 0x777777,
    roughness: 1,
    side: T.DoubleSide,
  })
  piece(head, faceGeo, face, 0, 0.082, 0.07, 0.215, 0.215, 0.215)
  const hair = solid(0x2a201d, 0.97)
  piece(head, sphere, hair, 0, 0.114, -0.059, 0.096, 0.117, 0.069)
  // Separate arm pivots keep the elbow on the door and the hand clear of the face.
  const upperArm = new T.Group(),
    forearm = new T.Group()
  car.add(upperArm, forearm)
  const upper = bar(upperArm, [0, 0, 0], [0, 1, 0], 0.061, cloth, 0.049)
  const lowerArm = bar(forearm, [0, 0, 0], [0, 1, 0], 0.049, skin, 0.031)
  const joint = piece(car, sphere, skin, 0, 0, 0, 0.048, 0.049, 0.047)
  const hand = new T.Group()
  car.add(hand)
  piece(hand, sphere, skin, 0, 0, 0, 0.034, 0.027, 0.053)
  for (let i = 0; i < 4; i++)
    piece(
      hand,
      sphere,
      skin,
      -0.022 + i * 0.014,
      -0.01,
      -0.053 + 0.003 * Math.abs(i - 1),
      0.008,
      0.013,
      0.035,
    )
  const shoulder = new T.Vector3(),
    elbow = new T.Vector3(),
    wrist = new T.Vector3(),
    axis = new T.Vector3(),
    upright = new T.Vector3(0, 1, 0)
  function limb(group: T.Group, mesh: T.Mesh, start: T.Vector3, end: T.Vector3) {
    axis.subVectors(end, start)
    const len = axis.length()
    group.position.copy(start)
    group.quaternion.setFromUnitVectors(upright, axis.normalize())
    mesh.scale.y = len
    mesh.position.y = len / 2
  }
  const plumeMap = canvasMap(32, 128, (c) => {
    const g = c.createLinearGradient(0, 128, 0, 0)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.18, 'rgba(251,247,240,.96)')
    g.addColorStop(0.63, 'rgba(255,189,106,.61)')
    g.addColorStop(1, 'rgba(241,93,52,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 32, 128)
  })
  const flames: T.Mesh[] = []
  for (const side of [-1, 1]) {
    for (let layer = 0; layer < 2; layer++) {
      const flameMat = new T.MeshBasicMaterial({
        map: plumeMap,
        color: layer ? 0xbcefff : 0xffa157,
        transparent: true,
        opacity: layer ? 0.86 : 0.48,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
      const flame = piece(
        car,
        new T.ConeGeometry(layer ? 0.047 : 0.083, 1, 16),
        flameMat,
        side * 0.62,
        0.275,
        2.28,
      )
      flame.rotation.x = Math.PI / 2
      flames.push(flame)
    }
  }
  const smokeTex = canvasMap(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(235,230,217,.65)')
    g.addColorStop(1, 'rgba(235,230,217,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  const smoke = new T.InstancedMesh(
    box,
    new T.MeshBasicMaterial({ map: smokeTex, transparent: true, opacity: 0.25, depthWrite: false }),
    14,
  )
  car.add(smoke)
  const dummy = new T.Object3D()
  function update(j: Journey, clock: number, dt: number) {
    wheels.forEach((w) => (w.rotation.x -= (dt * j.speed) / 0.355))
    const ending =
      j.phase === 'contact' ? 1 : j.phase === 'window' ? T.MathUtils.smoothstep(j.time, 0.5, 3.1) : 0
    driver.position.set(-0.455 - ending * 0.328, 0.99 + ending * 0.1, 0.105 + ending * 0.075)
    driver.rotation.z = ending * 0.37
    head.position.set(-ending * 0.077, 0.027, 0)
    head.rotation.y = -Math.PI + ending * 1.29
    head.rotation.x = -ending * 0.16
    shoulder.set(-0.595 - ending * 0.312, 0.91 + ending * 0.108, 0.15 + ending * 0.05)
    elbow.set(-0.68 - ending * 0.345, 0.74 + ending * 0.099, 0.22 + ending * 0.01)
    wrist.set(-0.5 - ending * 0.54, 0.76 + ending * 0.063, -0.07 + ending * 0.032)
    limb(upperArm, upper, shoulder, elbow)
    limb(forearm, lowerArm, elbow, wrist)
    joint.position.copy(elbow)
    hand.position.copy(wrist)
    hand.rotation.x = -0.25
    windows.forEach((w) => {
      const v = j.phase === 'contact' ? 1 : j.phase === 'window' ? T.MathUtils.smoothstep(j.time, 0, 1.2) : 0
      w.scale.y = 1 - v * 0.99
      w.position.y = 0.81 * v * 0.99
      w.visible = v < 0.995
    })
    flames.forEach((f, i) => {
      const length = (0.14 + j.chapter * 0.23) * (i % 2 ? 0.63 : 1) * (1 + 0.13 * Math.sin(clock * 43 + i))
      f.visible = j.phase === 'race' && j.chapter > 0
      f.scale.y = length
      f.position.z = 2.25 + length / 2
    })
    smoke.visible = j.phase !== 'parked' && j.phase !== 'sound'
    for (let i = 0; i < 14; i++) {
      const p = (clock * 0.92 + i / 14) % 1
      dummy.position.set(
        (i % 2 ? -0.62 : 0.62) + 0.06 * Math.sin(i + p * 3),
        0.275 + p * p * 0.29,
        2.24 + p * (0.75 + Math.min(1, j.speed / 40)),
      )
      dummy.scale.setScalar(0.07 + p * 0.14)
      dummy.scale.z *= 0.55
      dummy.updateMatrix()
      smoke.setMatrixAt(i, dummy.matrix)
    }
    smoke.instanceMatrix.needsUpdate = true
  }
  return { car, update }
}
