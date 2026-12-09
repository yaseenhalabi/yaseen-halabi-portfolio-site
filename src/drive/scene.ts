import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { createCar } from './car'
export { loadCarBody } from './car'
import { canvasMap } from './geometry'
import { lenses, marks, type Journey } from './journey'
import { createWorld, terrain } from './world'

export function mountDrive(
  host: HTMLDivElement,
  body: T.Group,
  j: Journey,
  onFrame: (dt: number) => void,
  onFailure: () => void,
) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setSize(host.clientWidth, host.clientHeight)
  const maxRatio = Math.min(window.devicePixelRatio, 1.65)
  renderer.setPixelRatio(maxRatio)
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 0.99
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  host.appendChild(renderer.domElement)
  renderer.domElement.setAttribute('aria-hidden', 'true')
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(45, 1, 0.045, 340)
  const world = createWorld(),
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
      o.castShadow = true
      o.receiveShadow = true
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
      void main() { ray = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform sampler2D sky;
      uniform float loaded, wash, sunset;
      uniform vec3 zenith, horizon, sunDir;
      varying vec3 ray;
      void main() {
        vec3 r = normalize(ray);
        vec2 uv = vec2(fract(atan(r.z,r.x) * .15915494 + .33), asin(clamp(r.y,-1.,1.)) * .31830989 + .5);
        vec3 photo = texture2D(sky, uv).rgb;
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
  sky.renderOrder = -10
  scene.add(sky)
  let disposed = false,
    environment: T.Texture | undefined
  new HDRLoader().load(
    '/drive/prairie-sky.hdr',
    (tex) => {
      if (disposed) {
        tex.dispose()
        return
      }
      tex.mapping = T.EquirectangularReflectionMapping
      environment = tex
      scene.environment = tex
      skyMat.uniforms.sky.value = tex
      skyMat.uniforms.loaded.value = 1
    },
    undefined,
    () => {},
  )
  const probeMap = new T.WebGLCubeRenderTarget(host.clientWidth < 640 ? 64 : 128, { type: T.HalfFloatType })
  const probe = new T.CubeCamera(0.15, 300, probeMap)
  const prefilter = new T.PMREMGenerator(renderer)
  let localReflection: ReturnType<T.PMREMGenerator['fromCubemap']> | undefined
  let lastDistrict = -1
  function reflectDistrict(distance: number) {
    const district =
      distance < 58
        ? 0
        : distance < 91
          ? 1
          : distance < 163
            ? 2
            : distance < 284
              ? 3
              : distance < 490
                ? 4
                : distance < 850
                  ? 5
                  : 6
    if (district === lastDistrict || !environment) return
    lastDistrict = district
    vehicle.car.visible = false
    probe.position.set(0, 1.05, 0)
    renderer.shadowMap.autoUpdate = false
    probe.update(renderer, scene)
    renderer.shadowMap.autoUpdate = true
    localReflection = prefilter.fromCubemap(probeMap.texture, localReflection)
    vehicle.reflective.forEach((material) => {
      material.envMap = localReflection!.texture
      material.envMapIntensity = 1.12
      material.needsUpdate = true
    })
    vehicle.car.visible = true
  }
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
  const skidMarks = [-0.9, 0.9].map((x) => {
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
  let narrow = false,
    first = true,
    last = 0,
    clock = 0,
    request = 0,
    frameCount = 0,
    frameTime = 0
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    narrow = w / h < 0.83
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    world.resize(narrow)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  function render(now: number) {
    if (disposed || document.hidden) return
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
      mark.position.z = 1.32 + length / 2
    }
    world.update(distance, clock)
    world.world.position.set(0, -terrain(distance), distance)
    vehicle.car.rotation.x = Math.atan2(terrain(distance + 1) - terrain(distance - 1), 2)
    shadow.rotation.x = -Math.PI / 2 + vehicle.car.rotation.x
    vehicle.car.position.y = 0.009
    vehicle.update(j, clock, dt)
    const dusk = T.MathUtils.smoothstep(distance, 249, 300) * (1 - T.MathUtils.smoothstep(distance, 393, 443))
    const white = T.MathUtils.smoothstep(distance, 700, 935)
    const coast = T.MathUtils.smoothstep(distance, 410, 475) * (1 - white)
    const london =
      T.MathUtils.smoothstep(distance, 122, 157) * (1 - T.MathUtils.smoothstep(distance, 233, 263))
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
      const t = T.MathUtils.smoothstep(time, 0, 2.1)
      pos.set(T.MathUtils.lerp(-0.48, -4, t), 1.8, T.MathUtils.lerp(5.3, 3.85, t))
      nextTarget.set(0, 1.0, -1.1)
      lens = 100 - 50 * t
    } else {
      const v = j.speed / 220
      pos.set(-0.55 + Math.sin(clock * 8) * v * 0.027, 1.57 + v * 0.32, 4.95 + Math.min(1, v) * 0.4)
      nextTarget.set(0, 0.66, -3.1)
    }
    const a = first ? 1 : 1 - Math.exp(-snap * dt)
    camera.position.lerp(pos, a)
    target.lerp(nextTarget, a)
    camera.lookAt(target)
    camera.fov = T.MathUtils.lerp(camera.fov, lens, a)
    camera.updateProjectionMatrix()
    sky.position.copy(camera.position)
    if (!first) reflectDistrict(distance)
    renderer.render(scene, camera)
    first = false
    if (elapsed > 0 && frameCount < 65) {
      frameTime += dt
      frameCount++
      if (frameCount === 65 && frameTime / frameCount > 0.034) renderer.setPixelRatio(Math.min(1, maxRatio))
    }
    request = requestAnimationFrame(render)
  }
  function visibility() {
    cancelAnimationFrame(request)
    last = 0
    if (!document.hidden) request = requestAnimationFrame(render)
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
    probeMap.dispose()
    localReflection?.dispose()
    prefilter.dispose()
    disposeMeshes(scene)
    environment?.dispose()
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
