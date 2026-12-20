import { describe, expect, it } from 'vitest'
import {
  buildGoogleCalendarUrl,
  buildIcsContent,
  buildOutlookCalendarUrl,
  localDateTimeToUtcIso,
  type CalendarEventInput,
} from '../calendar-links'

const sampleEvent: CalendarEventInput = {
  uid: 'rezerwacja-209ea3c7',
  title: 'Pobyt: Pokój dwuosobowy — Pensjonat Jaśmin Rowy',
  description: 'Numer rezerwacji: 209EA3C7\nOferta: Pokój dwuosobowy',
  location: 'Pensjonat Jaśmin, Rowy',
  startDate: '2027-01-27',
  startTime: '15:00',
  endDate: '2027-01-28',
  endTime: '10:00',
  timeZone: 'Europe/Warsaw',
}

describe('calendar-links', () => {
  it('converts Europe/Warsaw winter (CET) and summer (CEST) times to UTC ISO', () => {
    expect(localDateTimeToUtcIso('2027-01-27', '15:00', 'Europe/Warsaw')).toBe(
      '2027-01-27T14:00:00Z',
    )
    expect(localDateTimeToUtcIso('2027-07-15', '15:00', 'Europe/Warsaw')).toBe(
      '2027-07-15T13:00:00Z',
    )
  })

  it('builds a valid Google Calendar template URL', () => {
    const url = new URL(buildGoogleCalendarUrl(sampleEvent))
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render')
    expect(url.searchParams.get('action')).toBe('TEMPLATE')
    expect(url.searchParams.get('dates')).toBe('20270127T150000/20270128T100000')
    expect(url.searchParams.get('ctz')).toBe('Europe/Warsaw')
    expect(url.searchParams.get('text')).toBe(sampleEvent.title)
    expect(url.searchParams.get('location')).toBe(sampleEvent.location)
  })

  it('builds a valid Outlook.com compose URL with UTC timestamps', () => {
    const url = new URL(buildOutlookCalendarUrl(sampleEvent))
    expect(url.origin + url.pathname).toBe('https://outlook.live.com/calendar/0/action/compose')
    expect(url.searchParams.get('rru')).toBe('addevent')
    expect(url.searchParams.get('startdt')).toBe('2027-01-27T14:00:00Z')
    expect(url.searchParams.get('enddt')).toBe('2027-01-28T09:00:00Z')
    expect(url.searchParams.get('subject')).toBe(sampleEvent.title)
  })

  it('builds RFC 5545 .ics content with escaped characters and CRLF endings', () => {
    const fixedNow = new Date('2026-12-20T21:30:00Z')
    const ics = buildIcsContent(sampleEvent, fixedNow)

    expect(ics.includes('\r\n')).toBe(true)
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('END:VCALENDAR')
    expect(ics).toContain('TZID:Europe/Warsaw')
    expect(ics).toContain('UID:rezerwacja-209ea3c7@jasminrowy.pl')
    expect(ics).toContain('DTSTAMP:20261220T213000Z')
    expect(ics).toContain('DTSTART;TZID=Europe/Warsaw:20270127T150000')
    expect(ics).toContain('DTEND;TZID=Europe/Warsaw:20270128T100000')
    expect(ics).toContain('LOCATION:Pensjonat Jaśmin\\, Rowy')
    expect(ics).toContain('DESCRIPTION:Numer rezerwacji: 209EA3C7\\nOferta: Pokój dwuosobowy')
  })
})
