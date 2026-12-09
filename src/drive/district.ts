import * as T from 'three'
import { box } from './geometry'

const pole = new T.CylinderGeometry(0.5, 0.5, 1, 10)
const v1 = new T.Vector3(),
  v2 = new T.Vector3(),
  up = new T.Vector3(0, 1, 0)
export class District {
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
  finish(castsShadows = true) {
    this.batches.forEach((gs, mat) =>
      gs.forEach((transforms, geo) => {
        const m = new T.InstancedMesh(geo, mat, transforms.length)
        transforms.forEach((t, i) => m.setMatrixAt(i, t))
        m.matrixAutoUpdate = false
        m.castShadow = castsShadows && transforms.length < 1200
        m.receiveShadow = true
        m.computeBoundingSphere()
        this.group.add(m)
      }),
    )
    this.batches.clear()
    return this.group
  }
}
