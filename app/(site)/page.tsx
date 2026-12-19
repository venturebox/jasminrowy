import BookingLanding from '@/components/booking-landing'
import { cms } from '@/lib/cms'

export default async function Page() {
  const entries = await cms.getEntries('apartments')
  const stays = entries
    .filter((entry) => entry.data.status === 'published')
    .map((entry) => ({ id: entry.slug, ...entry.data }))
    .sort((a, b) => a.guests - b.guests)

  return <BookingLanding stays={stays} />
}
