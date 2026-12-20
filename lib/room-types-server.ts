import { BOOKING_CATALOG } from '@/lib/booking-catalog'
import { createClient } from '@/lib/supabase/server'
import {
  BED_TYPE_LABELS,
  ROOM_AMENITY_LABELS,
  type BuiltInRoomAmenity,
  type RoomBedConfig,
} from '@/src/types/schedule'

export interface PublicRoomTypeOverride {
  id: string
  name: string
  capacity: number
  pricePerNight: number
  areaSqm: number
  shortDescription: string | null
  description: string | null
  bedsSummary: string | null
  amenities: string[]
}

interface RoomTypeRow {
  id: string
  name: string
  capacity: number
  price_per_night: number | string
  area_sqm: number
  short_description: string | null
  description: string | null
  beds: RoomBedConfig[] | null
  amenities: string[] | null
}

function mapAmenityLabels(keys: string[] | null): string[] {
  if (!Array.isArray(keys) || keys.length === 0) return []
  return keys.map((key) =>
    key in ROOM_AMENITY_LABELS
      ? ROOM_AMENITY_LABELS[key as BuiltInRoomAmenity]
      : key,
  )
}

function formatBedsSummary(beds: RoomBedConfig[] | null): string | null {
  if (!Array.isArray(beds) || beds.length === 0) return null
  const parts = beds
    .filter((b) => b && b.count > 0 && b.type in BED_TYPE_LABELS)
    .map((b) => `${b.count} × ${BED_TYPE_LABELS[b.type].toLowerCase()}`)
  return parts.length > 0 ? parts.join(' + ') : null
}

export async function getPublicRoomTypeOverridesBySlug(): Promise<
  Record<string, PublicRoomTypeOverride>
> {
  const catalogEntries = Object.values(BOOKING_CATALOG)
  const roomTypeIds = catalogEntries.map((c) => c.roomTypeId)
  if (roomTypeIds.length === 0) return {}

  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('room_types')
      .select(
        'id, name, capacity, price_per_night, area_sqm, short_description, description, beds, amenities',
      )
      .in('id', roomTypeIds)

    if (error || !data) return {}

    const byId = new Map<string, PublicRoomTypeOverride>()
    for (const row of data as RoomTypeRow[]) {
      byId.set(row.id, {
        id: row.id,
        name: row.name,
        capacity: row.capacity,
        pricePerNight: Number(row.price_per_night),
        areaSqm: row.area_sqm,
        shortDescription: row.short_description,
        description: row.description,
        bedsSummary: formatBedsSummary(row.beds),
        amenities: mapAmenityLabels(row.amenities),
      })
    }

    const bySlug: Record<string, PublicRoomTypeOverride> = {}
    for (const item of catalogEntries) {
      const found = byId.get(item.roomTypeId)
      if (found) bySlug[item.slug] = found
    }
    return bySlug
  } catch {
    return {}
  }
}

export async function getPublicRoomTypeOverrideBySlug(
  slug: string,
): Promise<PublicRoomTypeOverride | null> {
  const map = await getPublicRoomTypeOverridesBySlug()
  return map[slug] ?? null
}
