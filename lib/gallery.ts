import { unstable_cache } from 'next/cache'
import { createPublicClient } from '@/lib/supabase/public'

export interface PublicGalleryPhoto {
  id: string
  src: string
  alt: string
  title: string
}

export const FALLBACK_PUBLIC_GALLERY_PHOTOS: PublicGalleryPhoto[] = [
  { id: 'fallback-0', src: '/rowy-coast.png', title: 'Widok na plażę i Bałtyk', alt: 'Apartament Jaśmin z widokiem na plażę i Bałtyk' },
  { id: 'fallback-1', src: '/gallery-bedroom.png', title: 'Sypialnia', alt: 'Jasna sypialnia z naturalnymi, nadmorskimi dodatkami' },
  { id: 'fallback-2', src: '/gallery-kitchen.png', title: 'Kuchnia i jadalnia', alt: 'Kuchnia i jadalnia w apartamencie Jaśmin' },
  { id: 'fallback-3', src: '/apartment-sosnowy.png', title: 'Taras wśród zieleni', alt: 'Taras apartamentu wśród nadmorskiej zieleni' },
  { id: 'fallback-4', src: '/gallery-beach.png', title: 'Plaża w Rowach', alt: 'Piaszczysta plaża i nadmorskie wydmy w okolicy Rowów' },
  { id: 'fallback-5', src: '/gallery-gardno.png', title: 'Jezioro Gardno', alt: 'Spokojne jezioro Gardno otoczone trzcinami i lasem' },
]

const fetchPublicGalleryPhotos = unstable_cache(
  async (): Promise<PublicGalleryPhoto[]> => {
    try {
      const supabase = createPublicClient()
      const { data, error } = await supabase
        .from('gallery_images')
        .select('id, url, title, alt')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false })

      if (error || !data || data.length === 0) {
        return FALLBACK_PUBLIC_GALLERY_PHOTOS
      }

      return data.map((row) => ({
        id: row.id,
        src: row.url,
        title: row.title,
        alt: row.alt || row.title,
      }))
    } catch {
      return FALLBACK_PUBLIC_GALLERY_PHOTOS
    }
  },
  ['public-gallery-photos'],
  { tags: ['public-gallery'], revalidate: 300 },
)

export async function getPublicGalleryPhotos(): Promise<PublicGalleryPhoto[]> {
  return fetchPublicGalleryPhotos()
}
