import BookingLanding from '@/components/booking-landing'
import { cms } from '@/lib/cms'
import { getPublicGalleryPhotos } from '@/lib/gallery'

export const revalidate = 60

export default async function Page() {
  const [entries, galleryPhotos] = await Promise.all([
    cms.getEntries('apartments'),
    getPublicGalleryPhotos(),
  ])
  const stays = entries
    .filter((entry) => entry.data.status === 'published')
    .map((entry) => ({ id: entry.slug, ...entry.data }))
    .sort((a, b) => a.guests - b.guests)

  return <BookingLanding stays={stays} galleryPhotos={galleryPhotos} />
}
