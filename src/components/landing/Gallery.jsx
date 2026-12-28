import { useState } from 'react'
import Reveal from './Reveal'
import { BUSINESS } from '../../lib/constants'

const OVERLAY_LABEL = `${BUSINESS.name} Events`
const FALLBACK_SRC = '/gallery-placeholder.svg'

const RATIOS = ['aspect-[4/5]', 'aspect-square', 'aspect-[4/3]']

// Filenames and dimensions come straight from
// scripts/compress-landing-gallery.mjs's output — width/height are baked
// in so the browser can reserve the right box before the image loads
// (no layout shift), even though the aspect-ratio classes above already
// do this visually; re-run that script and update this list together if
// the source photos ever change.
const GALLERY_FILES = [
  { file: 'gallery-1.webp', width: 1600, height: 1066 },
  { file: 'gallery-2.webp', width: 1600, height: 1200 },
  { file: 'gallery-3.webp', width: 1600, height: 1200 },
  { file: 'gallery-4.webp', width: 1536, height: 2048 },
  { file: 'gallery-5.webp', width: 1600, height: 1200 },
  { file: 'gallery-6.webp', width: 1536, height: 2048 },
  { file: 'gallery-7.webp', width: 1600, height: 1200 },
  { file: 'gallery-9.webp', width: 1600, height: 1200 },
  { file: 'gallery-10.webp', width: 1600, height: 1200 },
  { file: 'gallery-11.webp', width: 1537, height: 2048 },
  { file: 'gallery-12.webp', width: 1600, height: 1200 },
  { file: 'gallery-13.webp', width: 1530, height: 2040 },
  { file: 'gallery-14.webp', width: 1600, height: 1131 },
  { file: 'gallery-15.webp', width: 1600, height: 1200 },
]

const GALLERY_ITEMS = GALLERY_FILES.map((item, index) => ({
  ...item,
  src: `/gallery/${item.file}`,
  ratio: RATIOS[index % RATIOS.length],
}))

function GalleryImage({ src, width, height, alt }) {
  const [errored, setErrored] = useState(false)

  return (
    <img
      src={errored ? FALLBACK_SRC : src}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      onError={() => setErrored(true)}
      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
    />
  )
}

export default function Gallery() {
  return (
    <section id="gallery" className="bg-cream py-20 px-6">
      <div className="max-w-6xl mx-auto">
        <Reveal className="text-center">
          <h2 className="font-heading font-bold text-3xl sm:text-4xl text-wine">
            Moments We've Made Memorable
          </h2>
        </Reveal>

        <div className="mt-12 columns-2 sm:columns-3 gap-4 [column-fill:_balance]">
          {GALLERY_ITEMS.map((item, index) => (
            <Reveal key={item.src} delay={(index % 3) * 0.08} className="mb-4 break-inside-avoid">
              <div className={`group relative ${item.ratio} rounded-xl overflow-hidden cursor-pointer`}>
                <GalleryImage src={item.src} width={item.width} height={item.height} alt={OVERLAY_LABEL} />
                <div className="absolute inset-0 bg-wine/0 group-hover:bg-wine/60 transition-colors duration-300 flex items-center justify-center">
                  <span className="text-white font-heading font-semibold text-lg text-center px-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    {OVERLAY_LABEL}
                  </span>
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-12 text-center" delay={0.2}>
          <a
            href={BUSINESS.facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block bg-wine text-white font-semibold px-8 py-3.5 rounded-full shadow-md transition-all hover:bg-wine-dark hover:scale-[1.02]"
          >
            See More on Facebook
          </a>
        </Reveal>
      </div>
    </section>
  )
}
