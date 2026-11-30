// One-off: pulls every photo currently in the admin-uploaded /gallery
// system (Supabase gallery_photos table -> Cloudflare R2 URLs) down to
// public/gallery-photos/ as compressed WebP, and writes
// src/data/galleryPhotos.json describing them for the new static /gallery
// page. Shares its compression recipe with scripts/compress-landing-gallery.mjs
// via scripts/lib/compressToWebp.mjs.
//
// Run with: node --env-file=.env scripts/download-and-compress-gallery-photos.mjs
// (matches the existing scripts/migrate-gallery-to-r2.mjs convention of
// loading .env via Node's built-in flag rather than adding a dotenv dep)
// Requires VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY in .env (already
// there for the Vite app) — get_gallery_photos() is grant-executed to
// anon, so no service-role key is needed just to read the list.

import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import { compressToWebp, slugify } from './lib/compressToWebp.mjs'

const OUT_DIR = path.join(process.cwd(), 'public', 'gallery-photos')
const DATA_FILE = path.join(process.cwd(), 'src', 'data', 'galleryPhotos.json')

async function fetchPhotoList() {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY not found in .env')

  const res = await fetch(`${url}/rest/v1/rpc/get_gallery_photos`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: '{}',
  })
  if (!res.ok) throw new Error(`get_gallery_photos failed: HTTP ${res.status}`)
  return res.json()
}

// Two photos can share a storage_key's basename (e.g. two different
// categories' uuid.jpg happen to collide after slugifying), so disambiguate
// with a numeric suffix the same way instead of overwriting one with the
// other.
function uniqueName(base, used) {
  let name = base
  let n = 2
  while (used.has(name)) {
    name = `${base}-${n}`
    n += 1
  }
  used.add(name)
  return name
}

async function main() {
  const photos = await fetchPhotoList()
  console.log(`Fetched ${photos.length} rows from get_gallery_photos().`)

  await mkdir(OUT_DIR, { recursive: true })
  await mkdir(path.dirname(DATA_FILE), { recursive: true })

  const used = new Set()
  const entries = []
  let failed = 0

  for (const [index, photo] of photos.entries()) {
    const label = `[${index + 1}/${photos.length}]`
    try {
      const res = await fetch(photo.url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const inputBuffer = Buffer.from(await res.arrayBuffer())

      const { buffer, width, height, quality } = await compressToWebp(inputBuffer)

      const baseSlug = slugify(photo.storage_key || photo.id)
      const outName = `${uniqueName(baseSlug, used)}.webp`
      await writeFile(path.join(OUT_DIR, outName), buffer)

      entries.push({
        src: `/gallery-photos/${outName}`,
        width,
        height,
        category: photo.category,
        caption: photo.caption,
      })

      console.log(`${label} ${photo.storage_key} -> ${outName}  ${width}x${height}  ${(buffer.length / 1024).toFixed(0)}KB  q=${quality}`)
    } catch (err) {
      failed += 1
      console.error(`${label} FAILED (${photo.storage_key || photo.id}): ${err.message}`)
    }
  }

  await writeFile(DATA_FILE, JSON.stringify(entries, null, 2) + '\n')

  console.log(`\nDone. ${entries.length} downloaded + compressed, ${failed} failed.`)
  console.log(`Data file written: ${DATA_FILE}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
