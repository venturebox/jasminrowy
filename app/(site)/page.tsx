import BookingLanding from '@/components/booking-landing'
import { getAvailabilityForDates } from '@/lib/availability-server'
import { cms } from '@/lib/cms'
import { getPublicGalleryPhotos } from '@/lib/gallery'
import { getRoomPhotosBySlugMap } from '@/lib/room-photos-server'
import { getPublicRoomTypesList } from '@/lib/room-types-server'

export const dynamic = 'force-dynamic'

function dateValue(daysFromNow: number) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  return date.toISOString().slice(0, 10)
}

export default async function Page() {
  const initialCheckIn = dateValue(14)
  const initialCheckOut = dateValue(17)

  const [entries, galleryPhotos, initialAvailability, roomPhotosMap, remoteRoomTypes] =
    await Promise.all([
      cms.getEntries('apartments'),
      getPublicGalleryPhotos(),
      getAvailabilityForDates(initialCheckIn, initialCheckOut),
      getRoomPhotosBySlugMap(),
      getPublicRoomTypesList(),
    ])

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
      initialCheckIn={initialCheckIn}
      initialCheckOut={initialCheckOut}
      initialAvailability={initialAvailability}
    />
  )
}
