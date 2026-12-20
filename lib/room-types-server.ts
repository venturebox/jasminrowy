import { cache } from 'react'
import { BOOKING_CATALOG, getCatalogItemBySlug } from '@/lib/booking-catalog'
import { createClient } from '@/lib/supabase/server'
import {
  BED_TYPE_LABELS,
  ROOM_AMENITY_LABELS,
  type BuiltInRoomAmenity,
  type RoomBedConfig,
} from '@/src/types/schedule'

export interface PublicRoomTypeOverride {
  id: string
  slug: string
  name: string
  category: string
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
  slug: string | null
  name: string
  category: string | null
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

const SLUG_BY_ID_FALLBACK = new Map(
  Object.values(BOOKING_CATALOG).map((item) => [item.roomTypeId, item.slug]),
)

function mapRoomTypeRow(row: RoomTypeRow): PublicRoomTypeOverride | null {
  const slug = row.slug?.trim() || SLUG_BY_ID_FALLBACK.get(row.id)
  if (!slug) return null
  return {
    id: row.id,
    slug,
    name: row.name,
    category: row.category ?? '2-osobowy',
    capacity: row.capacity,
    pricePerNight: Number(row.price_per_night),
    areaSqm: row.area_sqm,
    shortDescription: row.short_description,
    description: row.description,
    bedsSummary: formatBedsSummary(row.beds),
    amenities: mapAmenityLabels(row.amenities),
  }
}

export const getPublicRoomTypesList = cache(async (): Promise<PublicRoomTypeOverride[]> => {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('room_types')
      .select(
        'id, slug, name, category, capacity, price_per_night, area_sqm, short_description, description, beds, amenities',
      )
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })

    if (error || !data) return []

    return (data as RoomTypeRow[])
      .map(mapRoomTypeRow)
      .filter((item): item is PublicRoomTypeOverride => item !== null)
  } catch {
    return []
  }
})

export async function getPublicRoomTypeOverridesBySlug(): Promise<
  Record<string, PublicRoomTypeOverride>
> {
  const list = await getPublicRoomTypesList()
  const bySlug: Record<string, PublicRoomTypeOverride> = {}
  for (const item of list) {
    bySlug[item.slug] = item
  }
  return bySlug
}

export const getPublicRoomTypeOverrideBySlug = cache(async (
  slug: string,
): Promise<PublicRoomTypeOverride | null> => {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('room_types')
      .select(
        'id, slug, name, category, capacity, price_per_night, area_sqm, short_description, description, beds, amenities',
      )
      .eq('slug', slug)
      .maybeSingle()

    if (!error && data) {
      return mapRoomTypeRow(data as RoomTypeRow)
    }

    const fallback = BOOKING_CATALOG[slug]
    if (!fallback) return null

    const { data: byIdData, error: byIdError } = await supabase
      .from('room_types')
      .select(
        'id, slug, name, category, capacity, price_per_night, area_sqm, short_description, description, beds, amenities',
      )
      .eq('id', fallback.roomTypeId)
      .maybeSingle()

    if (byIdError || !byIdData) return null
    return mapRoomTypeRow(byIdData as RoomTypeRow)
  } catch {
    return null
  }
})
