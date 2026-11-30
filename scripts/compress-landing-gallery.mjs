// One-off (re-runnable) compressor for the homepage teaser gallery's
// static images — NOT the admin-uploaded /gallery page, which is a
// separate, R2-backed system untouched by this script (see
// CLOUDFLARE_R2_SETUP.md / scripts/migrate-gallery-to-r2.mjs for that one).
//
// Reads public/gallery/*.{jpg,jpeg,png}, resizes to max width 1600px,
// re-encodes as WebP searching downward from quality 82 until the file is
// under the target size (or hits a quality floor, to avoid mush), and
// writes lowercase-hyphenated filenames back into public/gallery/ — then
// removes the original files it replaced.
//
// Run with: node scripts/compress-landing-gallery.mjs

import { readdir, unlink, writeFile } from 'fs/promises'
import path from 'path'
import sharp from 'sharp'

const GALLERY_DIR = path.join(process.cwd(), 'public', 'gallery')
const MAX_WIDTH = 1600
const TARGET_BYTES = 300 * 1024
const QUALITY_FLOOR = 40

function slugify(filename) {
  const base = path.basename(filename, path.extname(filename))
  return (
    base
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') + '.webp'
  )
}

async function compressOne(sourcePath) {
  const original = sharp(sourcePath)
  const meta = await original.metadata()

  let quality = 82
  let buffer
  let info

  // Step quality down until under the target size, or hit the floor —
  // whichever comes first. mozjpeg-grade WebP rarely needs to go this low;
  // this just guards against an unusually busy/noisy source photo.
  while (true) {
    const resized = sharp(sourcePath).resize({ width: MAX_WIDTH, withoutEnlargement: true }).webp({ quality })
    ;({ data: buffer, info } = await resized.toBuffer({ resolveWithObject: true }))
    if (buffer.length <= TARGET_BYTES || quality <= QUALITY_FLOOR) break
    quality -= 6
  }

  return { buffer, width: info.width, height: info.height, quality, originalWidth: meta.width }
}

async function main() {
  const entries = await readdir(GALLERY_DIR)
  const sourceFiles = entries.filter((f) => /\.(jpe?g|png)$/i.test(f))

  if (sourceFiles.length === 0) {
    console.log('No .jpg/.jpeg/.png files found in public/gallery — nothing to do.')
    return
  }

  const results = []

  for (const file of sourceFiles) {
    const sourcePath = path.join(GALLERY_DIR, file)
    const outName = slugify(file)
    const outPath = path.join(GALLERY_DIR, outName)

    const { buffer, width, height, quality } = await compressOne(sourcePath)
    // Write the already-encoded WebP bytes as-is — piping `buffer` back
    // through sharp().toFile() here would decode and re-encode it a second
    // time at sharp's default webp quality, silently discarding the
    // quality we just searched for and (confirmed by testing) sometimes
    // producing a *larger* file than the one we measured.
    await writeFile(outPath, buffer)
    await unlink(sourcePath)

    results.push({ from: file, to: outName, width, height, bytes: buffer.length, quality })
    console.log(
      `${file} -> ${outName}  ${width}x${height}  ${(buffer.length / 1024).toFixed(0)}KB  q=${quality}`
    )
  }

  console.log(`\nDone. ${results.length} images compressed in place.`)
  console.log(JSON.stringify(results, null, 2))
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
