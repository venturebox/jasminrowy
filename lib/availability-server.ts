import {
  computeRoomAvailability,
  type AvailabilityStatus,
  type RoomAvailabilityResult,
} from '@/lib/availability-core'
import { BOOKING_CATALOG, getCatalogItemBySlug } from '@/lib/booking-catalog'
import { createClient } from '@/lib/supabase/server'
import type { ReservationSource } from '@/src/types/schedule'

export type { AvailabilityStatus, RoomAvailabilityResult }
export { computeRoomAvailability }

interface UnitRow {
  id: string
  room_type_id: string
  active: boolean
}

interface RoomTypeRow {
  id: string
  slug: string | null
  price_per_night: number | string
}

interface ReservationRow {
  room_type_id: string
  unit_id: string | null
  check_in: string
  check_out: string
  status: string
}

interface RoomBlockRow {
  unit_id: string
  room_type_id: string
  date: string
  block_type: 'checkin_closed' | 'closed' | null
  allowed_source: ReservationSource | null
}

interface DailyRateRow {
  room_type_id: string
  date: string
  price: number | string
}

interface CatalogTarget {
  slug: string
  roomTypeId: string
  fallbackTotalUnits: number
  basePricePerNight: number
}

const SLUG_BY_ID_FALLBACK = new Map(
  Object.values(BOOKING_CATALOG).map((item) => [item.roomTypeId, item]),
)

export async function getAvailabilityForDates(
  checkIn: string,
  checkOut: string,
  slugFilter?: string,
  bookingSource: ReservationSource = 'website',
): Promise<Record<string, RoomAvailabilityResult>> {
  const supabase = await createClient()

  let roomTypesQuery = supabase
    .from('room_types')
    .select('id, slug, price_per_night')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (slugFilter) {
    roomTypesQuery = roomTypesQuery.eq('slug', slugFilter)
  }

  const roomTypesRes = await roomTypesQuery

  let targets: CatalogTarget[] = []
  if (!roomTypesRes.error && roomTypesRes.data && roomTypesRes.data.length > 0) {
    for (const row of roomTypesRes.data as RoomTypeRow[]) {
      const fallback = SLUG_BY_ID_FALLBACK.get(row.id)
      const slug = row.slug?.trim() || fallback?.slug
      if (!slug) continue
      targets.push({
        slug,
        roomTypeId: row.id,
        fallbackTotalUnits: fallback?.totalUnits ?? 0,
        basePricePerNight: Number(row.price_per_night),
      })
    }
  } else {
    const fallbackItems = slugFilter
      ? [getCatalogItemBySlug(slugFilter)].filter(
          (item): item is NonNullable<typeof item> => item !== null,
        )
      : Object.values(BOOKING_CATALOG)
    targets = fallbackItems.map((item) => ({
      slug: item.slug,
      roomTypeId: item.roomTypeId,
      fallbackTotalUnits: item.totalUnits,
      basePricePerNight: item.pricePerNight,
    }))
  }

  if (targets.length === 0) return {}

  const roomTypeIds = targets.map((t) => t.roomTypeId)

  const [unitsRes, reservationsRes, blocksRes, ratesRes] = await Promise.all([
    supabase
      .from('units')
      .select('id, room_type_id, active')
      .in('room_type_id', roomTypeIds)
      .eq('active', true),
    supabase
      .from('reservations')
      .select('room_type_id, unit_id, check_in, check_out, status')
      .in('room_type_id', roomTypeIds)
      .lt('check_in', checkOut)
      .gt('check_out', checkIn),
    supabase
      .from('room_blocks')
      .select('unit_id, room_type_id, date, block_type, allowed_source')
      .in('room_type_id', roomTypeIds)
      .gte('date', checkIn)
      .lt('date', checkOut),
    supabase
      .from('daily_rates')
      .select('room_type_id, date, price')
      .in('room_type_id', roomTypeIds)
      .gte('date', checkIn)
      .lt('date', checkOut),
  ])

  const activeUnitsByType = new Map<string, string[]>()
  if (!unitsRes.error && unitsRes.data) {
    for (const row of unitsRes.data as UnitRow[]) {
      const list = activeUnitsByType.get(row.room_type_id) ?? []
      list.push(row.id)
      activeUnitsByType.set(row.room_type_id, list)
    }
  }

  const reservationsByType = new Map<
    string,
    Array<{ unitId: string | null; checkIn: string; checkOut: string }>
  >()
  if (!reservationsRes.error && reservationsRes.data) {
    for (const row of reservationsRes.data as ReservationRow[]) {
      const list = reservationsByType.get(row.room_type_id) ?? []
      list.push({
        unitId: row.unit_id,
        checkIn: String(row.check_in).slice(0, 10),
        checkOut: String(row.check_out).slice(0, 10),
      })
      reservationsByType.set(row.room_type_id, list)
    }
  }

  const blocksByType = new Map<
    string,
    Array<{
      unitId: string
      date: string
      blockType: 'checkin_closed' | 'closed' | null
      allowedSource: ReservationSource | null
    }>
  >()
  if (!blocksRes.error && blocksRes.data) {
    for (const row of blocksRes.data as RoomBlockRow[]) {
      const list = blocksByType.get(row.room_type_id) ?? []
      list.push({
        unitId: row.unit_id,
        date: String(row.date).slice(0, 10),
        blockType: row.block_type ?? null,
        allowedSource: row.allowed_source ?? null,
      })
      blocksByType.set(row.room_type_id, list)
    }
  }

  const ratesByType = new Map<string, Record<string, number>>()
  if (!ratesRes.error && ratesRes.data) {
    for (const row of ratesRes.data as DailyRateRow[]) {
      const map = ratesByType.get(row.room_type_id) ?? {}
      map[String(row.date).slice(0, 10)] = Number(row.price)
      ratesByType.set(row.room_type_id, map)
    }
  }

  const results: Record<string, RoomAvailabilityResult> = {}
  for (const target of targets) {
    results[target.slug] = computeRoomAvailability({
      slug: target.slug,
      roomTypeId: target.roomTypeId,
      fallbackTotalUnits: target.fallbackTotalUnits,
      basePricePerNight: target.basePricePerNight,
      checkIn,
      checkOut,
      bookingSource,
      activeUnitIds: activeUnitsByType.get(target.roomTypeId) ?? [],
      reservations: reservationsByType.get(target.roomTypeId) ?? [],
      blocks: blocksByType.get(target.roomTypeId) ?? [],
      dailyRatesByDate: ratesByType.get(target.roomTypeId) ?? {},
    })
  }

  return results
}
