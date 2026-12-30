import BookingLanding from '@/components/booking-landing'
import { cms } from '@/lib/cms'
import { getPublicGalleryPhotos } from '@/lib/gallery'
import { getRoomPhotosBySlugMap } from '@/lib/room-photos-server'
import { getPublicRoomTypesList } from '@/lib/room-types-server'

export const revalidate = 60

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ header?: string | string[] }>
}) {
  const [resolvedSearchParams, entries, galleryPhotos, roomPhotosMap, remoteRoomTypes] =
    await Promise.all([
      searchParams,
      cms.getEntries('apartments'),
      getPublicGalleryPhotos(),
      getRoomPhotosBySlugMap(),
      getPublicRoomTypesList(),
    ])

  const rawHeader = Array.isArray(resolvedSearchParams.header)
    ? resolvedSearchParams.header[0]
    : resolvedSearchParams.header
  const heroVariant: '1' | '2' | '3' =
    rawHeader === '2' || rawHeader === '3' ? rawHeader : '1'

  const cmsBySlug = new Map(
    entries
      .filter((entry) => entry.data.status === 'published')
      .map((entry) => [entry.slug, entry.data]),
  )

  const stays =
    remoteRoomTypes.length > 0
      ? remoteRoomTypes
          .map((rt) => {
            const cmsFallback = cmsBySlug.get(rt.slug)
            const cover = roomPhotosMap[rt.slug]?.cover
            return {
              id: rt.slug,
              name: rt.name,
              detail: rt.shortDescription?.trim() || cmsFallback?.detail || rt.name,
              image: cover?.src ?? cmsFallback?.image ?? '/rowy-coast.png',
              imageAlt: cover?.alt || cmsFallback?.imageAlt || rt.name,
              guests: rt.capacity,
              beds: rt.bedsSummary ?? cmsFallback?.beds ?? 'Do ustalenia',
              size: `${rt.areaSqm} m²`,
              price: rt.pricePerNight,
              rating: cmsFallback?.rating ?? '9,6',
              reviews: cmsFallback?.reviews ?? 0,
              label: cmsFallback?.label ?? rt.category,
              features:
                rt.amenities.length > 0
                  ? rt.amenities
                  : (cmsFallback?.features ?? []),
            }
          })
          .sort((a, b) => a.guests - b.guests)
      : entries
          .filter((entry) => entry.data.status === 'published')
          .map((entry) => {
            const cover = roomPhotosMap[entry.slug]?.cover
            return {
              id: entry.slug,
              ...entry.data,
              image: cover?.src ?? entry.data.image,
              imageAlt: cover?.alt || entry.data.imageAlt,
            }
          })
          .sort((a, b) => a.guests - b.guests)

  return (
    <BookingLanding
      stays={stays}
      galleryPhotos={galleryPhotos}
      heroVariant={heroVariant}
    />
  )
}
