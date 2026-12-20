import BookingLanding from '@/components/booking-landing'
import { getAvailabilityForDates } from '@/lib/availability-server'
import { cms } from '@/lib/cms'
import { getPublicGalleryPhotos } from '@/lib/gallery'

export const dynamic = 'force-dynamic'

function dateValue(daysFromNow: number) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  return date.toISOString().slice(0, 10)
}

export default async function Page() {
  const initialCheckIn = dateValue(14)
  const initialCheckOut = dateValue(17)

  const [entries, galleryPhotos, initialAvailability] = await Promise.all([
    cms.getEntries('apartments'),
    getPublicGalleryPhotos(),
    getAvailabilityForDates(initialCheckIn, initialCheckOut),
  ])

  const stays = entries
    .filter((entry) => entry.data.status === 'published')
    .map((entry) => ({ id: entry.slug, ...entry.data }))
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
