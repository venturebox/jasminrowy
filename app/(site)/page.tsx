import BookingLanding from '@/components/booking-landing'
import { getAvailabilityForDates } from '@/lib/availability-server'
import { cms } from '@/lib/cms'
import { getPublicGalleryPhotos } from '@/lib/gallery'
import { getRoomPhotosBySlugMap } from '@/lib/room-photos-server'

export const dynamic = 'force-dynamic'

function dateValue(daysFromNow: number) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  return date.toISOString().slice(0, 10)
}

export default async function Page() {
  const initialCheckIn = dateValue(14)
  const initialCheckOut = dateValue(17)

  const [entries, galleryPhotos, initialAvailability, roomPhotosMap] = await Promise.all([
    cms.getEntries('apartments'),
    getPublicGalleryPhotos(),
    getAvailabilityForDates(initialCheckIn, initialCheckOut),
    getRoomPhotosBySlugMap(),
  ])

  const stays = entries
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
