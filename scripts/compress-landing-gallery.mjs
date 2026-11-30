// One-off (re-runnable) compressor for the homepage teaser gallery's
// static images (src/components/landing/Gallery.jsx). Shares its core
// resize/quality-search recipe with scripts/download-and-compress-gallery-photos.mjs
// via scripts/lib/compressToWebp.mjs.
//
// Reads public/gallery/*.{jpg,jpeg,png}, resizes to max width 1600px,
// re-encodes as WebP searching downward from quality 82 until the file is
// under ~300KB (or hits a quality floor, to avoid mush), and writes
// lowercase-hyphenated filenames back into public/gallery/ — then removes
// the original files it replaced.
//
// Run with: node scripts/compress-landing-gallery.mjs

import { readFile, readdir, unlink, writeFile } from 'fs/promises'
import path from 'path'
import { compressToWebp, slugify } from './lib/compressToWebp.mjs'

const GALLERY_DIR = path.join(process.cwd(), 'public', 'gallery')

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
    const outName = `${slugify(file)}.webp`
    const outPath = path.join(GALLERY_DIR, outName)

    const inputBuffer = await readFile(sourcePath)
    const { buffer, width, height, quality } = await compressToWebp(inputBuffer)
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
