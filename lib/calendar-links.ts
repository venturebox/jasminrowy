export interface CalendarEventInput {
  uid: string
  title: string
  description: string
  location: string
  /** ISO date string YYYY-MM-DD */
  startDate: string
  /** 24h time string HH:MM */
  startTime: string
  /** ISO date string YYYY-MM-DD */
  endDate: string
  /** 24h time string HH:MM */
  endTime: string
  timeZone?: string
}

const DEFAULT_TIME_ZONE = 'Europe/Warsaw'

function toCompactDateTime(date: string, time: string): string {
  const cleanDate = date.replace(/-/g, '')
  const [hh = '00', mm = '00'] = time.split(':')
  return `${cleanDate}T${hh.padStart(2, '0')}${mm.padStart(2, '0')}00`
}

/**
 * Converts a wall-clock date/time in the given IANA time zone (default Europe/Warsaw)
 * to a UTC ISO-8601 string (YYYY-MM-DDTHH:mm:ssZ), accounting for DST.
 */
export function localDateTimeToUtcIso(
  date: string,
  time: string,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0)

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })

  const parts = formatter.formatToParts(new Date(utcGuess))
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0)

  const tzHour = get('hour') === 24 ? 0 : get('hour')
  const tzAsUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    tzHour,
    get('minute'),
    get('second'),
  )

  const offsetMs = tzAsUtc - utcGuess
  return new Date(utcGuess - offsetMs).toISOString().replace(/\.\d{3}Z$/, 'Z')
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

/**
 * Builds a Google Calendar event creation URL.
 */
export function buildGoogleCalendarUrl(event: CalendarEventInput): string {
  const timeZone = event.timeZone ?? DEFAULT_TIME_ZONE
  const start = toCompactDateTime(event.startDate, event.startTime)
  const end = toCompactDateTime(event.endDate, event.endTime)

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${start}/${end}`,
    ctz: timeZone,
    details: event.description,
    location: event.location,
  })

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

/**
 * Builds an Outlook.com web calendar compose URL.
 */
export function buildOutlookCalendarUrl(event: CalendarEventInput): string {
  const timeZone = event.timeZone ?? DEFAULT_TIME_ZONE
  const startdt = localDateTimeToUtcIso(event.startDate, event.startTime, timeZone)
  const enddt = localDateTimeToUtcIso(event.endDate, event.endTime, timeZone)

  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: event.title,
    startdt,
    enddt,
    body: event.description,
    location: event.location,
  })

  return `https://outlook.live.com/calendar/0/action/compose?${params.toString()}`
}

/**
 * Builds an RFC 5545 .ics calendar file string with Europe/Warsaw VTIMEZONE.
 */
export function buildIcsContent(event: CalendarEventInput, now: Date = new Date()): string {
  const timeZone = event.timeZone ?? DEFAULT_TIME_ZONE
  const dtStamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const dtStart = toCompactDateTime(event.startDate, event.startTime)
  const dtEnd = toCompactDateTime(event.endDate, event.endTime)

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pensjonat Jasmin Rowy//Rezerwacja//PL',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE',
    `TZID:${timeZone}`,
    'BEGIN:DAYLIGHT',
    'TZOFFSETFROM:+0100',
    'TZOFFSETTO:+0200',
    'TZNAME:CEST',
    'DTSTART:19700329T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
    'END:DAYLIGHT',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0200',
    'TZOFFSETTO:+0100',
    'TZNAME:CET',
    'DTSTART:19701025T030000',
    'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:${event.uid}@jasminrowy.pl`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;TZID=${timeZone}:${dtStart}`,
    `DTEND;TZID=${timeZone}:${dtEnd}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(event.description)}`,
    `LOCATION:${escapeIcsText(event.location)}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ]

  return `${lines.join('\r\n')}\r\n`
}

/**
 * Triggers a client-side download of an .ics calendar file.
 */
export function downloadIcsFile(event: CalendarEventInput, filename: string): void {
  const ics = buildIcsContent(event)
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.ics') ? filename : `${filename}.ics`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
