import * as T from 'three'

export const box = new T.BoxGeometry()
export const sphere = new T.SphereGeometry(1, 24, 18)
export function solid(color: T.ColorRepresentation, roughness = 0.68, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness })
}
export function piece(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w = 1,
  h = 1,
  d = 1,
) {
  const mesh = new T.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, d)
  parent.add(mesh)
  return mesh
}
export function bar(parent: T.Object3D, a: number[], b: number[], r: number, mat: T.Material, end = r) {
  const from = new T.Vector3(...a),
    to = new T.Vector3(...b)
  const delta = to.clone().sub(from)
  const mesh = new T.Mesh(new T.CylinderGeometry(end, r, delta.length(), 12), mat)
  mesh.position.copy(from).lerp(to, 0.5)
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize())
  parent.add(mesh)
  return mesh
}
export function polygon(parent: T.Object3D, points: number[][], mat: T.Material) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3))
  const indices = []
  for (let i = 1; i < points.length - 1; i++) indices.push(0, i, i + 1)
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, mat)
  parent.add(mesh)
  return mesh
}
export function canvasMap(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
