import * as T from 'three'

// Each strip holds the six faces of a prefiltered cubemap, from sharp to rough.
// Log-encoded radiance preserves bright reflections in a small, lossless WebP.
const radiance = Uint16Array.from({ length: 256 }, (_, i) =>
  T.DataUtils.toHalfFloat((2 ** ((15 * i) / 255) - 1) / 32),
)

export async function loadReflection(name: string, manager: T.LoadingManager) {
  const image = await new T.ImageLoader(manager).loadAsync('/drive/light-' + name + '.webp')
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const base = canvas.width / 6
  const faces = Array.from({ length: 6 }, (_, face) => {
    const mipmaps: T.CompressedTextureMipmap[] = []
    for (let size = base, top = 0; size >= 1 && top + size <= canvas.height; top += size, size >>= 1) {
      const pixels = new Uint16Array(size * size * 4)
      for (let y = 0; y < size; y++) {
        let src = ((top + y) * canvas.width + face * size) * 4
        for (let x = 0; x < size; x++, src += 4) {
          const dst = (y * size + x) * 4
          pixels[dst] = radiance[data[src]]
          pixels[dst + 1] = radiance[data[src + 1]]
          pixels[dst + 2] = radiance[data[src + 2]]
          pixels[dst + 3] = 0x3c00
        }
      }
      mipmaps.push({ data: pixels, width: size, height: size })
    }
    return { mipmaps, width: base, height: base }
  })
  const texture = new T.CompressedCubeTexture(faces, undefined, T.HalfFloatType)
  texture.isPMREMTexture = true
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}
