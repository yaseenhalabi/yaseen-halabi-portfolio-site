import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { createCar } from './car'
import { canvasMap } from './geometry'
import { lenses, marks, type Journey } from './journey'
import { createWorld, terrain } from './world'

export function mountDrive(
  host: HTMLDivElement,
  j: Journey,
  onFrame: (dt: number) => void,
  onFailure: () => void,
) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setSize(host.clientWidth, host.clientHeight)
  const maxRatio = Math.min(window.devicePixelRatio, 1.65)
  renderer.setPixelRatio(maxRatio)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.89
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  host.appendChild(renderer.domElement)
  renderer.domElement.setAttribute('aria-hidden', 'true')
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(45, 1, 0.045, 340)
  const world = createWorld(),
    vehicle = createCar()
  scene.add(world.world, vehicle.car)
  const hemi = new T.HemisphereLight(0xfff2d5, 0x625442, 1.18)
  const sun = new T.DirectionalLight(0xffdfaf, 2.5)
  sun.position.set(-13, 15, -10)
  scene.add(hemi, sun)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 18, bottom: -15, near: 0.1, far: 65 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.022
  sun.shadow.bias = -0.00025
  vehicle.car.traverse((o) => {
    if (o instanceof T.Mesh && !o.material.transparent) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  const fog = new T.FogExp2(0xd6cdb3, 0.008)
  scene.fog = fog
  const skyTint = new T.Color(0xf4e5c7)
  // The final white city dissolves out of the same photographed sky.
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { sky: { value: null }, loaded: { value: 0 }, wash: { value: 0 }, tint: { value: skyTint } },
    vertexShader:
      'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D sky;uniform float loaded;uniform float wash;uniform vec3 tint;varying vec3 ray;
    void main(){vec3 r=normalize(ray);float a=atan(r.z,r.x)*0.159154943+0.33;
    vec3 photo=texture2D(sky,vec2(fract(a),asin(clamp(r.y,-1.,1.))*0.31830989+.5)).rgb;
    vec3 base=mix(vec3(.98,.76,.53),vec3(.30,.57,.77),smoothstep(-.05,.6,r.y));
    vec3 color=mix(base,photo*tint,loaded);gl_FragColor=vec4(mix(color,vec3(2.9),wash),1.);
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
  shadow.position.y = 0.018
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
    let remain = Math.min(elapsed, 2)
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
    vehicle.car.position.y = 0.009 + (phase === 'race' ? 0.004 * Math.sin(clock * 37) : 0)
    vehicle.update(j, clock, dt)
    const dusk = T.MathUtils.smoothstep(distance, 249, 300) * (1 - T.MathUtils.smoothstep(distance, 393, 443))
    const white = T.MathUtils.smoothstep(distance, 700, 935)
    skyTint.setRGB(1 - 0.46 * dusk, 0.91 - 0.45 * dusk, 0.76 + 0.02 * dusk)
    skyMat.uniforms.wash.value = white
    fog.color.set(0xdfd5bf).lerp(color.set(0x9f9bac), dusk).lerp(color.set(0xf3f3ee), white)
    fog.density = 0.009 + dusk * 0.003 + white * 0.002
    hemi.intensity = 1.05 - 0.31 * dusk + white * 0.43
    sun.color.set(0xffdaa4).lerp(color.set(0xffac87), dusk).lerp(color.set(0xffffff), white)
    sun.intensity = 2.05 - 0.92 * dusk
    let lens = lenses[chapter],
      snap = 4.4
    if (phase === 'parked' || phase === 'sound') {
      const orbit = 0.075 * Math.sin(clock * 0.16)
      pos.set(narrow ? -1.15 : -2.0 + orbit, narrow ? 2.05 : 1.6, narrow ? 8.85 : 6.2)
      nextTarget.set(0, narrow ? 1.04 : 1.05, -1.05)
      lens = narrow ? 49 : 42
    } else if (phase === 'sign') {
      pos.set(narrow ? -12 : -8.8, narrow ? 2.4 : 2.05, 1.65 - time * 0.14)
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
      nextTarget.set(-0.76, 1.0, 0.16)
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
    const geometries = new Set<T.BufferGeometry>(),
      materials = new Set<T.Material>(),
      textures = new Set<T.Texture>()
    scene.traverse((o) => {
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
    environment?.dispose()
    renderer.dispose()
    renderer.domElement.remove()
  }
}
