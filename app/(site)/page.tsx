import BookingLanding from '@/components/booking-landing'
import { getAvailabilityForDates } from '@/lib/availability-server'
import { cms } from '@/lib/cms'
import { getPublicGalleryPhotos } from '@/lib/gallery'
import { getRoomPhotosBySlugMap } from '@/lib/room-photos-server'
import { getPublicRoomTypeOverridesBySlug } from '@/lib/room-types-server'

export const dynamic = 'force-dynamic'

function dateValue(daysFromNow: number) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  return date.toISOString().slice(0, 10)
}

export default async function Page() {
  const initialCheckIn = dateValue(14)
  const initialCheckOut = dateValue(17)

  const [entries, galleryPhotos, initialAvailability, roomPhotosMap, roomTypeOverrides] =
    await Promise.all([
      cms.getEntries('apartments'),
      getPublicGalleryPhotos(),
      getAvailabilityForDates(initialCheckIn, initialCheckOut),
      getRoomPhotosBySlugMap(),
      getPublicRoomTypeOverridesBySlug(),
    ])

  const stays = entries
    .filter((entry) => entry.data.status === 'published')
    .map((entry) => {
      const cover = roomPhotosMap[entry.slug]?.cover
      const override = roomTypeOverrides[entry.slug]
      return {
        id: entry.slug,
        ...entry.data,
        name: override?.name ?? entry.data.name,
        detail: override?.shortDescription?.trim() || entry.data.detail,
        guests: override?.capacity ?? entry.data.guests,
        beds: override?.bedsSummary ?? entry.data.beds,
        price: override?.pricePerNight ?? entry.data.price,
        size: override ? `${override.areaSqm} m²` : entry.data.size,
        features:
          override && override.amenities.length > 0
            ? override.amenities
            : entry.data.features,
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
