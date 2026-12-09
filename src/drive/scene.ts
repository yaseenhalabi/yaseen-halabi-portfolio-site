import * as T from 'three'
import { loadReflection } from './reflections'
import { createCar } from './car'
export { loadCarBody } from './car'
import { canvasMap } from './geometry'
import { brakeSeconds, lenses, marks, stops, type Journey } from './journey'
import { createWorld, terrain } from './world'

export function mountDrive(
  host: HTMLDivElement,
  signLinks: HTMLElement,
  body: T.Group,
  j: Journey,
  onFrame: (dt: number) => void,
  onFailure: () => void,
  onLoading: (fraction: number) => void,
) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 0.99
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = T.PCFShadowMap
  host.appendChild(renderer.domElement)
  renderer.domElement.setAttribute('aria-hidden', 'true')
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(45, 1, 0.045, 340)
  let districtsPrepared = 0,
    texturesLoaded = 0,
    texturesSettled = false,
    reportedReady = false
  const reportLoading = () => onLoading(0.35 * districtsPrepared + 0.6 * texturesLoaded)
  const manager = new T.LoadingManager(
    () => {
      texturesSettled = true
    },
    (_, loaded, total) => {
      texturesLoaded = loaded / total
      if (!reportedReady) reportLoading()
    },
  )
  manager.onStart = () => {
    texturesSettled = false
  }
  const world = createWorld(host.clientWidth / host.clientHeight < 0.83, manager),
    vehicle = createCar(body)
  scene.add(world.world, vehicle.car)
  scene.environmentIntensity = 0.56
  const hemi = new T.HemisphereLight(0xb8dfff, 0x687648, 0.88)
  const sun = new T.DirectionalLight(0xffdfaf, 2.5)
  sun.position.set(-14, 16, 8)
  scene.add(hemi, sun)
  sun.castShadow = true
  const shadowSize = host.clientWidth < 640 ? 1024 : 2048
  sun.shadow.mapSize.set(shadowSize, shadowSize)
  sun.shadow.radius = 2
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 18, bottom: -15, near: 0.1, far: 65 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.012
  sun.shadow.bias = -0.00025
  vehicle.car.traverse((o) => {
    if (o instanceof T.Mesh && !o.material.transparent) {
      // The opaque shell and tires cast the vehicle silhouette. Trim and cabin details receive it.
      o.castShadow = o.material.name === 'Attitude Black metallic' || o.material.name === 'Tire'
      // Keep the driver's expression legible under the roof during the window close-up.
      o.receiveShadow = o.material.name !== 'Driver portrait'
    }
  })
  const fog = new T.FogExp2(0xd6cdb3, 0.008)
  scene.fog = fog
  const zenith = new T.Color(),
    horizon = new T.Color()
  // Start each district from a different daylight palette, then put the photographed
  // cloud structure back over it so the sky retains its real high-frequency detail.
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      sky: { value: null },
      loaded: { value: 0 },
      wash: { value: 0 },
      zenith: { value: zenith },
      horizon: { value: horizon },
      sunDir: { value: new T.Vector3() },
      sunset: { value: 0 },
    },
    vertexShader: `varying vec3 ray;
      void main() { ray = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform sampler2D sky;
      uniform float loaded, wash, sunset;
      uniform vec3 zenith, horizon, sunDir;
      varying vec3 ray;
      void main() {
        vec3 r = normalize(ray);
        vec2 uv = vec2(fract(atan(r.z,r.x) * .15915494 + .33), asin(clamp(r.y,-1.,1.)) * .31830989 + .5);
        vec3 photo = 4. * texture2D(sky, uv).rgb;
        float whiteness = photo.r / max(.008, photo.b);
        float cloud = smoothstep(.52, .94, whiteness) * loaded * smoothstep(-.045, .085, r.y);
        vec3 air = mix(horizon, zenith, pow(smoothstep(-.065,.72,r.y), .65));
        float luminance = dot(photo, vec3(.2126,.7152,.0722));
        vec3 cloudLight = mix(vec3(1.13,1.12,1.03), vec3(1.52,.61,.36), sunset);
        vec3 daylight = mix(air, cloudLight * (.36 + .95 * luminance), cloud * .94);
        float sunGlow = max(0., dot(r, sunDir));
        daylight += vec3(1.,.78,.44) * (.19 * pow(sunGlow, 24.) + 2. * pow(sunGlow, 950.));
        gl_FragColor = vec4(mix(daylight, vec3(3.5), wash), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const sky = new T.Mesh(new T.SphereGeometry(245, 48, 28), skyMat)
  sky.renderOrder = 10
  scene.add(sky)
  let disposed = false
  const skyTexture = new T.TextureLoader(manager).load('/drive/prairie-sky.webp', () => {
    skyMat.uniforms.loaded.value = 1
  })
  skyTexture.colorSpace = T.SRGBColorSpace
  skyMat.uniforms.sky.value = skyTexture

  const reflections = new Map<number, Promise<T.Texture | undefined>>()
  const ownedReflections = new Set<T.Texture>()
  function reflection(index: number) {
    let pending = reflections.get(index)
    if (!pending) {
      pending = loadReflection(index < 0 ? 'global' : String(index), manager)
        .then((texture) => {
          if (disposed) {
            texture.dispose()
            return
          }
          ownedReflections.add(texture)
          return texture
        })
        .catch(() => undefined)
      reflections.set(index, pending)
    }
    return pending
  }
  void reflection(-1).then((texture) => {
    if (!disposed && texture) scene.environment = texture
  })
  let lastDistrict = -1
  function reflectDistrict(district: number) {
    if (district === lastDistrict) return
    lastDistrict = district
    void reflection(district).then((texture) => {
      if (!texture || disposed || district !== lastDistrict) return
      vehicle.reflective.forEach((material) => {
        if (!material.envMap) material.needsUpdate = true
        material.envMap = texture
        material.envMapIntensity = 1.12
      })
    })
  }
  reflectDistrict(0)
  for (let district = 1; district <= stops.length + 1; district++) void reflection(district)
  const shade = canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 4, 64, 64, 64)
    g.addColorStop(0, 'rgba(15,12,10,.87)')
    g.addColorStop(0.52, 'rgba(21,20,18,.62)')
    g.addColorStop(1, 'rgba(21,20,18,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const shadow = new T.Mesh(
    new T.PlaneGeometry(3.3, 6.4),
    new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.022
  scene.add(shadow)
  const rubber = new T.MeshBasicMaterial({
    color: 0x666765,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  })
  const skidMarks = [-0.793, 0.793].map((x) => {
    const mesh = new T.Mesh(new T.PlaneGeometry(0.17, 1), rubber)
    mesh.position.x = x
    mesh.rotation.x = -Math.PI / 2
    scene.add(mesh)
    return mesh
  })
  const target = new T.Vector3(0, 1, 0),
    nextTarget = new T.Vector3(),
    pos = new T.Vector3(),
    color = new T.Color()
  const viewport = new T.Matrix4(),
    linkToBoard = new T.Matrix4(),
    linkToScreen = new T.Matrix4()
  let narrow = false,
    first = true,
    snapAfterResize = false,
    last = 0,
    clock = 0,
    request = 0,
    frameCount = 0,
    frameTime = 0,
    quality = 1,
    width = 0,
    height = 0
  function setResolution() {
    // Keep retina screens inside a two-megapixel budget.
    const ratio = Math.min(devicePixelRatio, 1.65, Math.sqrt(2_000_000 / (width * height)))
    renderer.setDrawingBufferSize(width, height, ratio * quality)
  }
  function schedule() {
    if (!request && !document.hidden && !disposed) request = requestAnimationFrame(render)
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h || (w === width && h === height)) return
    width = w
    height = h
    // Convert Three's clip coordinates into CSS pixels after the perspective divide.
    viewport.set(w / 2, 0, 0, w / 2, 0, -h / 2, 0, h / 2, 0, 0, 1, 0, 0, 0, 0, 1)
    narrow = w / h < 0.83
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    setResolution()
    world.resize(narrow)
    if (!first && !request) {
      snapAfterResize = true
      last = 0
      schedule()
    }
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  let walkTime = 0
  let shadowDistance = -Infinity,
    shadowTime = -Infinity
  function render(now: number) {
    request = 0
    if (disposed || document.hidden) return
    if (districtsPrepared < 1) {
      districtsPrepared = world.prepareNextDistrict()
      reportLoading()
    }
    const elapsed = last ? Math.max(0, (now - last) / 1000) : 0
    const dt = Math.min(0.12, elapsed)
    last = now
    clock += dt
    // Narrative time follows active wall time, including on slower GPUs.
    // A keypress between frames starts its own interval at the input timestamp.
    let remain = Math.min(elapsed, Math.max(0, (now - j.lastInputTime) / 1000), 2)
    while (remain > 0) {
      const step = Math.min(0.04, remain)
      j.tick(step)
      remain -= step
    }
    onFrame(dt)
    const { phase, time, distance, chapter } = j
    for (const mark of skidMarks) {
      const length = Math.max(0, distance - marks[5])
      mark.visible = length > 0
      mark.scale.y = length
      mark.position.y = 0.017
      mark.position.z = 1.388 + length / 2
    }
    walkTime += dt * (phase === 'sign' ? 0.45 : 1)
    const { london, dusk, coast, white, district } = world.update(distance, clock, walkTime)
    world.world.position.set(0, -terrain(distance), distance)
    vehicle.car.rotation.x = Math.atan2(terrain(distance + 1) - terrain(distance - 1), 2)
    shadow.rotation.x = -Math.PI / 2 + vehicle.car.rotation.x
    vehicle.car.position.y = 0.009
    vehicle.update(j, clock, dt)
    zenith
      .set(0x2477ca)
      .lerp(color.set(0x397fab), london)
      .lerp(color.set(0x3c4fa4), dusk)
      .lerp(color.set(0x168bc3), coast)
    horizon
      .set(0xa0d9f1)
      .lerp(color.set(0xc3dde4), london)
      .lerp(color.set(0xffa567), dusk)
      .lerp(color.set(0xb4e5df), coast)
    skyMat.uniforms.wash.value = white
    skyMat.uniforms.sunset.value = dusk
    sun.position.set(-14 + 4 * coast, 18 - 11 * dusk + 3 * london, 9 - 14 * dusk)
    skyMat.uniforms.sunDir.value.copy(sun.position).normalize()
    fog.color.copy(horizon).lerp(color.set(0xf7fafb), white)
    fog.density = 0.0058 + london * 0.0023 + white * 0.006
    hemi.color.set(0xbbdfff).lerp(color.set(0x98a5ff), dusk)
    hemi.intensity = 0.65 + london * 0.18 + white * 0.32
    sun.color
      .set(0xffead0)
      .lerp(color.set(0xffb06a), dusk)
      .lerp(color.set(0xfff7df), coast)
      .lerp(color.set(0xffffff), white)
    sun.intensity = 2.25 - 0.8 * dusk - 0.35 * london
    let lens = lenses[chapter],
      snap = 4.4
    if (phase === 'parked') {
      const orbit = 0.075 * Math.sin(clock * 0.16)
      pos.set(narrow ? -1.15 : -2.0 + orbit, narrow ? 2.05 : 1.6, narrow ? 8.85 : 6.2)
      nextTarget.set(0, narrow ? 1.04 : 1.05, -1.05)
      lens = narrow ? 49 : 42
    } else if (phase === 'sign') {
      pos.set(narrow ? -12 : -10.1, narrow ? 2.4 : 2.32, 1.65 - time * 0.14)
      const signZ = j.distance - j.origin - 1.9
      nextTarget.set(narrow ? 1.55 : 1.15, narrow ? 2.5 : 2.4, signZ * (narrow ? 0.48 : 0.42))
      pos.z += signZ * (narrow ? 0.48 : 0.42)
      lens = narrow ? 57 : 46
      snap = 5
    } else if (phase === 'window' || phase === 'contact') {
      const t = phase === 'contact' ? 1 : T.MathUtils.smoothstep(time, 0, 2.9)
      pos.set(
        T.MathUtils.lerp(-4.0, narrow ? -2.95 : -2.62, t),
        T.MathUtils.lerp(1.8, 1.48, t),
        T.MathUtils.lerp(3.85, -0.39, t),
      )
      nextTarget.set(-0.83, 1.07, -0.095)
      lens = narrow ? 49 : 39
      snap = 5.4
    } else if (phase === 'brake') {
      const t = T.MathUtils.smoothstep(time, 0, brakeSeconds)
      pos.set(T.MathUtils.lerp(-0.48, -4, t), 1.8, T.MathUtils.lerp(5.3, 3.85, t))
      nextTarget.set(0, 1.0, -1.1)
      lens = 100 - 50 * t
    } else {
      const v = j.speed / 220
      pos.set(-0.55 + Math.sin(clock * 8) * v * 0.027, 1.57 + v * 0.32, 4.95 + Math.min(1, v) * 0.4)
      nextTarget.set(0, 0.66, -3.1)
    }
    const a = first || snapAfterResize ? 1 : 1 - Math.exp(-snap * dt)
    camera.position.lerp(pos, a)
    target.lerp(nextTarget, a)
    camera.lookAt(target)
    camera.fov = T.MathUtils.lerp(camera.fov, lens, a)
    camera.updateProjectionMatrix()
    sky.position.copy(camera.position)
    reflectDistrict(district)
    // Parked shadows are static. During the drive refresh them as the road moves,
    // and keep following the moving arm during the final window shot.
    if (
      Math.abs(distance - shadowDistance) > 0.12 ||
      ((phase === 'window' || phase === 'sign') && clock - shadowTime > 0.12)
    ) {
      renderer.shadowMap.needsUpdate = true
      shadowDistance = distance
      shadowTime = clock
    }
    renderer.render(scene, camera)
    if (phase === 'sign') {
      const board = world.signs[chapter]
      const { width: w, height: h, depth } = board.geometry.parameters
      // Anchor the DOM links to the footer of the printed face, in texture pixels.
      const pixel = w / (narrow ? 760 : 1152)
      linkToBoard.makeScale(pixel, (-pixel * board.scale.x) / board.scale.y, 1)
      linkToBoard.setPosition(-w / 2 + 50 * pixel, -h * 0.3, depth / 2 + 0.002)
      linkToScreen
        .copy(viewport)
        .multiply(camera.projectionMatrix)
        .multiply(camera.matrixWorldInverse)
        .multiply(board.matrixWorld)
        .multiply(linkToBoard)
      signLinks.style.transform = `matrix3d(${linkToScreen.elements.join(',')})`
      // The board passes behind the car during the initial turn of the camera.
      signLinks.style.visibility = time < 0.55 ? 'hidden' : 'visible'
    }
    if (!reportedReady && districtsPrepared === 1 && texturesSettled) {
      reportedReady = true
      onLoading(1)
    }
    snapAfterResize = false
    first = false
    if (elapsed > 0 && elapsed < 0.3) {
      frameTime += elapsed
      if (++frameCount === 60) {
        const average = frameTime / frameCount
        const next =
          average > 0.037
            ? Math.max(0.65, quality - 0.15)
            : average < 0.019
              ? Math.min(1, quality + 0.05)
              : quality
        if (next !== quality) {
          quality = next
          setResolution()
        }
        frameTime = frameCount = 0
      }
    }
    // The final portrait and film frame are stationary. Music has its own clock.
    if (phase !== 'contact' || time < 1) schedule()
  }
  function visibility() {
    cancelAnimationFrame(request)
    last = request = 0
    schedule()
  }
  function lost(e: Event) {
    e.preventDefault()
    onFailure()
  }
  document.addEventListener('visibilitychange', visibility)
  renderer.domElement.addEventListener('webglcontextlost', lost)
  render(performance.now())
  return () => {
    disposed = true
    cancelAnimationFrame(request)
    observer.disconnect()
    document.removeEventListener('visibilitychange', visibility)
    renderer.domElement.removeEventListener('webglcontextlost', lost)
    vehicle.reflective.forEach((material) => {
      material.envMap = null
    })
    scene.environment = null
    ownedReflections.forEach((texture) => texture.dispose())
    skyTexture.dispose()
    world.dispose()
    disposeMeshes(scene)
    renderer.dispose()
    renderer.domElement.remove()
  }
}

export function disposeMeshes(object: T.Object3D) {
  const geometries = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>(),
    textures = new Set<T.Texture>()
  object.traverse((o) => {
    if (o instanceof T.Mesh) {
      geometries.add(o.geometry)
      for (const mat of Array.isArray(o.material) ? o.material : [o.material]) materials.add(mat)
      if (o instanceof T.InstancedMesh) o.dispose()
    }
  })
  for (const mat of materials) {
    for (const value of Object.values(mat)) if (value instanceof T.Texture) textures.add(value)
    mat.dispose()
  }
  geometries.forEach((g) => g.dispose())
  textures.forEach((t) => t.dispose())
}
