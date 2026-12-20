import { BOOKING_CATALOG } from '@/lib/booking-catalog'
import { createClient } from '@/lib/supabase/server'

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

function mapRow(row: RoomPhotoRow): PublicRoomPhoto {
  return {
    id: row.id,
    src: row.url,
    alt: row.alt,
    isCover: row.is_cover,
    sortOrder: row.sort_order,
  }
}

export async function getRoomPhotosForType(
  roomTypeId: string,
): Promise<RoomPhotosBundle | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('room_photos')
      .select('id, room_type_id, url, alt, is_cover, sort_order')
      .eq('room_type_id', roomTypeId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })

    if (error || !data || data.length === 0) return null

    const photos = (data as RoomPhotoRow[]).map(mapRow)
    const cover = photos.find((p) => p.isCover) ?? photos[0] ?? null
    return { cover, photos }
  } catch {
    return null
  }
}

export async function getRoomPhotosBySlugMap(): Promise<
  Record<string, RoomPhotosBundle>
> {
  const catalogEntries = Object.values(BOOKING_CATALOG)
  const roomTypeIds = catalogEntries.map((item) => item.roomTypeId)
  if (roomTypeIds.length === 0) return {}

  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('room_photos')
      .select('id, room_type_id, url, alt, is_cover, sort_order')
      .in('room_type_id', roomTypeIds)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })

    if (error || !data || data.length === 0) return {}

    const byType = new Map<string, PublicRoomPhoto[]>()
    for (const row of data as RoomPhotoRow[]) {
      const list = byType.get(row.room_type_id) ?? []
      list.push(mapRow(row))
      byType.set(row.room_type_id, list)
    }

    const result: Record<string, RoomPhotosBundle> = {}
    for (const item of catalogEntries) {
      const photos = byType.get(item.roomTypeId)
      if (!photos || photos.length === 0) continue
      result[item.slug] = {
        cover: photos.find((p) => p.isCover) ?? photos[0] ?? null,
        photos,
      }
    }
    return result
  } catch {
    return {}
  }
}
