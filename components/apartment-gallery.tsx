'use client'

import Image from 'next/image'
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react'
import { useEffect, useState } from 'react'

export interface ApartmentPhoto {
  src: string
  alt: string
}

export default function ApartmentGallery({
  roomName,
  photos,
}: {
  roomName: string
  photos: ApartmentPhoto[]
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const previewPhotos = photos.slice(0, 3)
  const extraCount = Math.max(0, photos.length - 3)

  useEffect(() => {
    if (activeIndex === null) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null)
      if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev === null ? 0 : (prev + 1) % photos.length))
      }
      if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) =>
          prev === null ? 0 : (prev - 1 + photos.length) % photos.length,
        )
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [activeIndex, photos.length])

  return (
    <>
      <section className="apartment-gallery" aria-label={`Zdjęcia: ${roomName}`}>
        {previewPhotos.map((photo, index) => (
          <button
            key={photo.src}
            type="button"
            onClick={() => setActiveIndex(index)}
            className={`apartment-photo apartment-photo-${index + 1} group relative cursor-pointer border-0 p-0 text-left`}
            aria-label={`Powiększ zdjęcie ${index + 1} z ${photos.length}: ${photo.alt}`}
          >
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              priority={index === 0}
              sizes={
                index === 0
                  ? '(max-width: 700px) 100vw, 66vw'
                  : '(max-width: 700px) 100vw, 33vw'
              }
              className="transition duration-300 group-hover:scale-[1.02]"
            />
            {index === 2 && extraCount > 0 && (
              <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-black/75 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xs transition group-hover:bg-black/90">
                <Images className="h-3.5 w-3.5" aria-hidden="true" />
                Zobacz wszystkie ({photos.length})
              </span>
            )}
          </button>
        ))}
      </section>

      {activeIndex !== null && photos[activeIndex] && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/92 p-4 text-white backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Galeria zdjęć: ${roomName}`}
        >
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between py-2">
            <span className="text-xs font-medium text-stone-300">
              {roomName} · {activeIndex + 1} / {photos.length}
            </span>
            <button
              type="button"
              onClick={() => setActiveIndex(null)}
              aria-label="Zamknij galerię"
              className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative mx-auto flex min-h-0 w-full max-w-5xl flex-1 items-center justify-center">
            <button
              type="button"
              onClick={() =>
                setActiveIndex((activeIndex - 1 + photos.length) % photos.length)
              }
              aria-label="Poprzednie zdjęcie"
              className="absolute left-2 z-10 grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white transition hover:bg-black/85"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div className="relative h-full max-h-[72vh] w-full">
              <Image
                src={photos[activeIndex].src}
                alt={photos[activeIndex].alt}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </div>

            <button
              type="button"
              onClick={() => setActiveIndex((activeIndex + 1) % photos.length)}
              aria-label="Następne zdjęcie"
              className="absolute right-2 z-10 grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white transition hover:bg-black/85"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {photos.length > 1 && (
            <div className="mx-auto mt-3 flex max-w-5xl gap-2 overflow-x-auto pb-1">
              {photos.map((photo, idx) => (
                <button
                  key={photo.src}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Zdjęcie ${idx + 1}`}
                  className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-md border-2 transition ${
                    idx === activeIndex
                      ? 'border-amber-400 opacity-100'
                      : 'border-transparent opacity-55 hover:opacity-85'
                  }`}
                >
                  <Image
                    src={photo.src}
                    alt={photo.alt}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  )
}
