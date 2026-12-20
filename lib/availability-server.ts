import {
  computeRoomAvailability,
  type AvailabilityStatus,
  type RoomAvailabilityResult,
} from '@/lib/availability-core'
import { BOOKING_CATALOG, getCatalogItemBySlug } from '@/lib/booking-catalog'
import { createClient } from '@/lib/supabase/server'

export type { AvailabilityStatus, RoomAvailabilityResult }
export { computeRoomAvailability }

interface UnitRow {
  id: string
  room_type_id: string
  active: boolean
}

interface RoomTypeRow {
  id: string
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
  block_type: 'checkin_closed' | 'closed'
}

interface DailyRateRow {
  room_type_id: string
  date: string
  price: number | string
}

export async function getAvailabilityForDates(
  checkIn: string,
  checkOut: string,
  slugFilter?: string,
): Promise<Record<string, RoomAvailabilityResult>> {
  const catalogItems = slugFilter
    ? [getCatalogItemBySlug(slugFilter)].filter(
        (item): item is NonNullable<typeof item> => item !== null,
      )
    : Object.values(BOOKING_CATALOG)

  if (catalogItems.length === 0) return {}

  const roomTypeIds = catalogItems.map((c) => c.roomTypeId)
  const supabase = await createClient()

  const [roomTypesRes, unitsRes, reservationsRes, blocksRes, ratesRes] =
    await Promise.all([
      supabase
        .from('room_types')
        .select('id, price_per_night')
        .in('id', roomTypeIds),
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
        .select('unit_id, room_type_id, date, block_type')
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

  const basePriceByType = new Map<string, number>()
  if (!roomTypesRes.error && roomTypesRes.data) {
    for (const row of roomTypesRes.data as RoomTypeRow[]) {
      basePriceByType.set(row.id, Number(row.price_per_night))
    }
  }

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
    Array<{ unitId: string; date: string; blockType: 'checkin_closed' | 'closed' }>
  >()
  if (!blocksRes.error && blocksRes.data) {
    for (const row of blocksRes.data as RoomBlockRow[]) {
      const list = blocksByType.get(row.room_type_id) ?? []
      list.push({
        unitId: row.unit_id,
        date: String(row.date).slice(0, 10),
        blockType: row.block_type,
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
  for (const item of catalogItems) {
    results[item.slug] = computeRoomAvailability({
      slug: item.slug,
      roomTypeId: item.roomTypeId,
      fallbackTotalUnits: item.totalUnits,
      basePricePerNight: basePriceByType.get(item.roomTypeId) ?? item.pricePerNight,
      checkIn,
      checkOut,
      activeUnitIds: activeUnitsByType.get(item.roomTypeId) ?? [],
      reservations: reservationsByType.get(item.roomTypeId) ?? [],
      blocks: blocksByType.get(item.roomTypeId) ?? [],
      dailyRatesByDate: ratesByType.get(item.roomTypeId) ?? {},
    })
  }

  return results
}
