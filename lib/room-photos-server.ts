import { unstable_cache } from 'next/cache'
import { cache } from 'react'
import { BOOKING_CATALOG } from '@/lib/booking-catalog'
import { createPublicClient } from '@/lib/supabase/public'

export interface PublicRoomPhoto {
  id: string
  src: string
  alt: string
  isCover: boolean
  sortOrder: number
}

export interface RoomPhotosBundle {
  cover: PublicRoomPhoto | null
  photos: PublicRoomPhoto[]
}

interface RoomPhotoRow {
  id: string
  room_type_id: string
  url: string
  alt: string
  is_cover: boolean
  sort_order: number
}

interface RoomTypeSlugRow {
  id: string
  slug: string | null
}

function mapRow(row: RoomPhotoRow): PublicRoomPhoto {
  return {
    id: row.id,
    src: row.url,
    alt: row.alt,
    isCover: row.is_cover,
    sortOrder: row.sort_order,
  }
}

function buildBundle(rawPhotos: PublicRoomPhoto[]): RoomPhotosBundle {
  const cover = rawPhotos.find((p) => p.isCover) ?? rawPhotos[0] ?? null
  if (!cover) return { cover: null, photos: [] }
  const photos = [cover, ...rawPhotos.filter((p) => p.id !== cover.id)]
  return { cover, photos }
}

const fetchRoomPhotosForType = unstable_cache(
  async (roomTypeId: string): Promise<RoomPhotosBundle | null> => {
    try {
      const supabase = createPublicClient()
      const { data, error } = await supabase
        .from('room_photos')
        .select('id, room_type_id, url, alt, is_cover, sort_order')
        .eq('room_type_id', roomTypeId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })

      if (error || !data || data.length === 0) return null

      const photos = (data as RoomPhotoRow[]).map(mapRow)
      return buildBundle(photos)
    } catch {
      return null
    }
  },
  ['public-room-photos-by-type'],
  { tags: ['public-rooms', 'public-gallery'], revalidate: 300 },
)

export const getRoomPhotosForType = cache(async (
  roomTypeId: string,
): Promise<RoomPhotosBundle | null> => {
  return fetchRoomPhotosForType(roomTypeId)
})

const SLUG_BY_ID_FALLBACK = new Map(
  Object.values(BOOKING_CATALOG).map((item) => [item.roomTypeId, item.slug]),
)

const fetchRoomPhotosBySlugMap = unstable_cache(
  async (): Promise<Record<string, RoomPhotosBundle>> => {
    try {
      const supabase = createPublicClient()
      const [typesRes, photosRes] = await Promise.all([
        supabase.from('room_types').select('id, slug'),
        supabase
          .from('room_photos')
          .select('id, room_type_id, url, alt, is_cover, sort_order')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
      ])

      if (photosRes.error || !photosRes.data || photosRes.data.length === 0) {
        return {}
      }

      const slugByTypeId = new Map<string, string>(SLUG_BY_ID_FALLBACK)
      if (!typesRes.error && typesRes.data) {
        for (const row of typesRes.data as RoomTypeSlugRow[]) {
          const slug = row.slug?.trim()
          if (slug) slugByTypeId.set(row.id, slug)
        }
      }

      const byType = new Map<string, PublicRoomPhoto[]>()
      for (const row of photosRes.data as RoomPhotoRow[]) {
        const list = byType.get(row.room_type_id) ?? []
        list.push(mapRow(row))
        byType.set(row.room_type_id, list)
      }

      const result: Record<string, RoomPhotosBundle> = {}
      for (const [roomTypeId, photos] of byType.entries()) {
        const slug = slugByTypeId.get(roomTypeId)
        if (!slug || photos.length === 0) continue
        result[slug] = buildBundle(photos)
      }
      return result
    } catch {
      return {}
    }
  },
  ['public-room-photos-by-slug'],
  { tags: ['public-rooms', 'public-gallery'], revalidate: 300 },
)

export async function getRoomPhotosBySlugMap(): Promise<
  Record<string, RoomPhotosBundle>
> {
  return fetchRoomPhotosBySlugMap()
}
