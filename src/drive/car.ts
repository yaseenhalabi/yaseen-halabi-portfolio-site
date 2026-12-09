import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { bar, box, canvasMap, piece, solid, sphere } from './geometry'
import type { Journey } from './journey'
import faceData from './driver-face.json'

export async function loadCarBody() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.loadAsync('/drive/coupe.glb')
  return scene
}

export function createCar(body: T.Group) {
  const car = new T.Group()
  car.add(body)
  const wheels = body.children.filter((part) => part.name.startsWith('Wheel'))
  const pane = body.getObjectByName('DriverGlass')!
  const paneRest = pane.position.clone()
  const skin = solid(0xc98e73, 0.87),
    cloth = solid(0x244959, 0.91)
  let tailLights: T.MeshStandardMaterial | undefined
  const reflective = new Set<T.MeshStandardMaterial>()
  body.traverse((part) => {
    if (!(part instanceof T.Mesh)) return
    const mat = part.material
    if (mat.name === 'Brakelight') tailLights = mat
    if (mat.isMeshStandardMaterial && (mat.clearcoat || mat.name === 'Glass' || mat.name === 'Mirror')) {
      reflective.add(mat)
    }
  })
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
  const plateMat = new T.MeshStandardMaterial({ map: plate, roughness: 0.46 })
  const exhaust = solid(0xb9c3c8, 0.24, 0.8),
    bore = solid(0x141c22)
  const plateMount = piece(car, new RoundedBoxGeometry(0.54, 0.211, 0.048, 3, 0.021), bore, 0, 0.602, 1.94)
  plateMount.rotation.x = -0.15
  const registration = piece(car, new T.PlaneGeometry(0.495, 0.174), plateMat, 0, 0.603, 1.968)
  registration.rotation.x = -0.15
  for (const x of [-0.217, 0.217])
    for (const y of [-0.062, 0.062]) piece(registration, sphere, exhaust, x, y, 0.001, 0.008, 0.008, 0.004)
  const fins = new RoundedBoxGeometry(0.021, 0.115, 0.34, 2, 0.008)
  for (const x of [-0.38, -0.19, 0, 0.19, 0.38]) piece(car, fins, bore, x, 0.195, 1.81)
  for (const side of [-1, 1]) {
    const tip = piece(
      car,
      new T.CylinderGeometry(0.076, 0.071, 0.18, 24, 1, true),
      exhaust,
      side * 0.56,
      0.275,
      1.89,
    )
    tip.rotation.x = Math.PI / 2
    piece(car, new T.TorusGeometry(0.072, 0.006, 8, 36), exhaust, side * 0.56, 0.275, 1.982)
    const inner = piece(car, new T.CircleGeometry(0.069, 24), bore, side * 0.56, 0.275, 1.95)
    inner.scale.y = 0.96
  }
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
        side * 0.56,
        0.275,
        2.005,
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
  const rig = new T.Group()
  rig.add(car)
  for (const wheel of wheels) rig.attach(wheel)
  let previousSpeed = 0
  function update(j: Journey, clock: number, dt: number) {
    const acceleration = dt > 0 ? (j.speed - previousSpeed) / dt : 0
    previousSpeed = j.speed
    const loadTransfer = T.MathUtils.clamp(acceleration * 0.00036, -0.032, 0.022)
    car.rotation.x = T.MathUtils.damp(car.rotation.x, loadTransfer, 5.7, dt)
    car.position.y = Math.min(1, j.speed / 22) * 0.006 * Math.sin(j.distance * 2.4)
    wheels.forEach((w) => (w.rotation.x -= (dt * j.speed) / 0.384))
    const ending =
      j.phase === 'contact' ? 1 : j.phase === 'window' ? T.MathUtils.smoothstep(j.time, 0.5, 3.1) : 0
    driver.position.set(-0.455 - ending * 0.38, 1.01 + ending * 0.115, -0.22 + ending * 0.15)
    driver.rotation.z = ending * 0.37
    head.position.set(-ending * 0.077, 0.027, 0)
    head.rotation.y = -Math.PI + ending * 1.29
    head.rotation.x = -ending * 0.16
    shoulder.set(-0.595 - ending * 0.312, 0.94 + ending * 0.135, -0.19 + ending * 0.14)
    elbow.set(-0.68 - ending * 0.4, 0.78 + ending * 0.195, -0.28 + ending * 0.16)
    wrist.set(-0.5 - ending * 0.6, 0.8 + ending * 0.153, -0.57 + ending * 0.22)
    limb(upperArm, upper, shoulder, elbow)
    limb(forearm, lowerArm, elbow, wrist)
    joint.position.copy(elbow)
    hand.position.copy(wrist)
    hand.rotation.x = -0.25
    const open =
      j.phase === 'contact' ? 1 : j.phase === 'window' ? T.MathUtils.smoothstep(j.time, 0, 1.25) : 0
    pane.position.copy(paneRest)
    pane.position.y -= open * 0.46
    pane.position.x -= open * 0.14
    pane.visible = open < 0.995
    if (tailLights) tailLights.emissiveIntensity = j.phase === 'brake' ? 4.2 : 1.15
    flames.forEach((f, i) => {
      const length = (0.14 + j.chapter * 0.23) * (i % 2 ? 0.63 : 1) * (1 + 0.13 * Math.sin(clock * 43 + i))
      f.visible = j.phase === 'race' && j.chapter > 0
      f.scale.y = length
      f.position.z = 1.98 + length / 2
    })
    smoke.visible = j.phase !== 'parked'
    for (let i = 0; i < 14; i++) {
      const p = (clock * 0.92 + i / 14) % 1
      dummy.position.set(
        (i % 2 ? -0.56 : 0.56) + 0.06 * Math.sin(i + p * 3),
        0.275 + p * p * 0.29,
        1.98 + p * (0.75 + Math.min(1, j.speed / 40)),
      )
      dummy.scale.setScalar(0.07 + p * 0.14)
      dummy.scale.z *= 0.55
      dummy.updateMatrix()
      smoke.setMatrixAt(i, dummy.matrix)
    }
    smoke.instanceMatrix.needsUpdate = true
  }
  return { car: rig, update, reflective }
}
