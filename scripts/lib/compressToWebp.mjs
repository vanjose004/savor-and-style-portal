// Shared by scripts/compress-landing-gallery.mjs and
// scripts/download-and-compress-gallery-photos.mjs — the same "resize to
// max width, step quality down until under a byte target" WebP recipe,
// extracted so both call sites (one reading local files, one downloading
// from R2) stay in sync instead of drifting into two slightly different
// implementations.
import sharp from 'sharp'

export const MAX_WIDTH = 1600
export const TARGET_BYTES = 300 * 1024
export const QUALITY_FLOOR = 40

/**
 * @param {Buffer} inputBuffer - source image bytes (any format sharp reads)
 * @returns {Promise<{buffer: Buffer, width: number, height: number, quality: number}>}
 */
export async function compressToWebp(inputBuffer) {
  let quality = 82
  let buffer
  let info

  // Step quality down until under the target size, or hit the floor —
  // whichever comes first. mozjpeg-grade WebP rarely needs to go this low;
  // this just guards against an unusually busy/noisy source photo.
  while (true) {
    const resized = sharp(inputBuffer).resize({ width: MAX_WIDTH, withoutEnlargement: true }).webp({ quality })
    ;({ data: buffer, info } = await resized.toBuffer({ resolveWithObject: true }))
    if (buffer.length <= TARGET_BYTES || quality <= QUALITY_FLOOR) break
    quality -= 6
  }

  return { buffer, width: info.width, height: info.height, quality }
}

export function slugify(filename) {
  const base = filename.replace(/\.[^.]+$/, '')
  return base
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}
