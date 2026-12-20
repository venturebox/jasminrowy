export type AvailabilityStatus =
  | 'available'
  | 'limited'
  | 'checkin_blocked'
  | 'sold_out'

export interface RoomAvailabilityResult {
  slug: string
  roomTypeId: string
  totalUnits: number
  availableUnits: number
  nights: number
  totalPrice: number
  averageNightPrice: number
  status: AvailabilityStatus
  statusMessage: string
  isBookable: boolean
}

export interface PureAvailabilityInput {
  slug: string
  roomTypeId: string
  fallbackTotalUnits: number
  basePricePerNight: number
  checkIn: string
  checkOut: string
  activeUnitIds: string[]
  reservations: Array<{
    unitId: string | null
    checkIn: string
    checkOut: string
  }>
  blocks: Array<{
    unitId: string
    date: string
    blockType: 'checkin_closed' | 'closed'
  }>
  dailyRatesByDate: Record<string, number>
}

export function diffDaysIso(checkIn: string, checkOut: string): number {
  const start = Date.parse(`${checkIn}T00:00:00Z`)
  const end = Date.parse(`${checkOut}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end)) return 0
  return Math.round((end - start) / 86_400_000)
}

export function listStayNights(checkIn: string, nights: number): string[] {
  const start = new Date(`${checkIn}T00:00:00Z`)
  if (Number.isNaN(start.getTime()) || nights < 1) return []
  return Array.from({ length: nights }, (_, idx) => {
    const d = new Date(start)
    d.setUTCDate(d.getUTCDate() + idx)
    return d.toISOString().slice(0, 10)
  })
}

export function formatPlShortDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return iso
  return `${d}.${m}.${y}`
}

export function computeRoomAvailability(
  input: PureAvailabilityInput,
): RoomAvailabilityResult {
  const nights = diffDaysIso(input.checkIn, input.checkOut)
  const stayNights = listStayNights(input.checkIn, nights)
  const totalPrice =
    stayNights.length > 0
      ? stayNights.reduce(
          (sum, day) => sum + (input.dailyRatesByDate[day] ?? input.basePricePerNight),
          0,
        )
      : input.basePricePerNight
  const averageNightPrice =
    nights > 0 ? Math.round(totalPrice / nights) : input.basePricePerNight

  if (nights < 1) {
    return {
      slug: input.slug,
      roomTypeId: input.roomTypeId,
      totalUnits: input.activeUnitIds.length || input.fallbackTotalUnits,
      availableUnits: 0,
      nights: 0,
      totalPrice: 0,
      averageNightPrice,
      status: 'sold_out',
      statusMessage: 'Wybierz poprawną datę wyjazdu (min. 1 noc).',
      isBookable: false,
    }
  }

  const unitIds =
    input.activeUnitIds.length > 0
      ? input.activeUnitIds
      : Array.from({ length: input.fallbackTotalUnits }, (_, i) => `virtual-${i}`)
  const totalUnits = unitIds.length

  const freePhysicalUnits: string[] = []
  let blockedByCheckInCount = 0

  for (const unitId of unitIds) {
    const hasAssignedReservation = input.reservations.some(
      (res) =>
        res.unitId === unitId &&
        res.checkIn < input.checkOut &&
        res.checkOut > input.checkIn,
    )
    if (hasAssignedReservation) continue

    const hasClosedBlock = input.blocks.some(
      (b) =>
        b.unitId === unitId &&
        b.blockType === 'closed' &&
        b.date >= input.checkIn &&
        b.date < input.checkOut,
    )
    if (hasClosedBlock) continue

    const hasCheckInBlock = input.blocks.some(
      (b) =>
        b.unitId === unitId &&
        b.blockType === 'checkin_closed' &&
        b.date === input.checkIn,
    )
    if (hasCheckInBlock) {
      blockedByCheckInCount += 1
      continue
    }

    freePhysicalUnits.push(unitId)
  }

  let maxUnassignedOverlap = 0
  for (const day of stayNights) {
    const unassignedOnDay = input.reservations.filter(
      (res) => res.unitId === null && res.checkIn <= day && res.checkOut > day,
    ).length
    if (unassignedOnDay > maxUnassignedOverlap) {
      maxUnassignedOverlap = unassignedOnDay
    }
  }

  const availableUnits = Math.max(0, freePhysicalUnits.length - maxUnassignedOverlap)

  if (availableUnits === 0) {
    if (blockedByCheckInCount > 0 && freePhysicalUnits.length === 0) {
      return {
        slug: input.slug,
        roomTypeId: input.roomTypeId,
        totalUnits,
        availableUnits: 0,
        nights,
        totalPrice,
        averageNightPrice,
        status: 'checkin_blocked',
        statusMessage: `Zameldowanie w dniu ${formatPlShortDate(input.checkIn)} jest zablokowane.`,
        isBookable: false,
      }
    }

    return {
      slug: input.slug,
      roomTypeId: input.roomTypeId,
      totalUnits,
      availableUnits: 0,
      nights,
      totalPrice,
      averageNightPrice,
      status: 'sold_out',
      statusMessage: 'Brak wolnych pokoi w wybranym terminie.',
      isBookable: false,
    }
  }

  if (availableUnits <= 2) {
    return {
      slug: input.slug,
      roomTypeId: input.roomTypeId,
      totalUnits,
      availableUnits,
      nights,
      totalPrice,
      averageNightPrice,
      status: 'limited',
      statusMessage:
        availableUnits === 1
          ? 'Ostatni wolny pokój w tym terminie!'
          : `Zostały tylko ${availableUnits} pokoje w tym terminie`,
      isBookable: true,
    }
  }

  return {
    slug: input.slug,
    roomTypeId: input.roomTypeId,
    totalUnits,
    availableUnits,
    nights,
    totalPrice,
    averageNightPrice,
    status: 'available',
    statusMessage: `Dostępny · ${availableUnits} wolne pokoje`,
    isBookable: true,
  }
}
