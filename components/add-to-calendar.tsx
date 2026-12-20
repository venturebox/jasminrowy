'use client'

import { CalendarPlus, Check, Download, ExternalLink } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
  downloadIcsFile,
  type CalendarEventInput,
} from '@/lib/calendar-links'

interface AddToCalendarProps {
  reservationId: string
  roomName: string
  guestName: string
  guestsCount: number
  checkIn: string
  checkOut: string
  paidAmount: number
  totalAmount: number
}

export default function AddToCalendar({
  reservationId,
  roomName,
  guestName,
  guestsCount,
  checkIn,
  checkOut,
  paidAmount,
  totalAmount,
}: AddToCalendarProps) {
  const [downloaded, setDownloaded] = useState(false)

  const shortCode = reservationId.slice(0, 8).toUpperCase()

  const event: CalendarEventInput = useMemo(
    () => ({
      uid: `rezerwacja-${reservationId}`,
      title: `Pobyt: ${roomName} — Pensjonat Jaśmin Rowy`,
      location: 'Pensjonat Jaśmin, Rowy',
      startDate: checkIn,
      startTime: '15:00',
      endDate: checkOut,
      endTime: '10:00',
      timeZone: 'Europe/Warsaw',
      description: [
        `Numer rezerwacji: ${shortCode}`,
        `Oferta: ${roomName}`,
        `Gość: ${guestName}`,
        `Liczba gości: ${guestsCount} ${guestsCount === 1 ? 'osoba' : 'osoby'}`,
        'Zameldowanie: od 15:00 | Wymeldowanie: do 10:00',
        `Opłacono: ${paidAmount} zł (z ${totalAmount} zł)`,
      ].join('\n'),
    }),
    [reservationId, shortCode, roomName, guestName, guestsCount, checkIn, checkOut, paidAmount, totalAmount],
  )

  const googleUrl = useMemo(() => buildGoogleCalendarUrl(event), [event])
  const outlookUrl = useMemo(() => buildOutlookCalendarUrl(event), [event])

  const handleDownloadIcs = () => {
    downloadIcsFile(event, `rezerwacja-jasmin-rowy-${shortCode.toLowerCase()}.ics`)
    setDownloaded(true)
    setTimeout(() => setDownloaded(false), 3000)
  }

  return (
    <div className="mt-5 rounded-xl border border-stone-200 bg-stone-50/70 p-4">
      <div className="flex items-start gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-xs font-bold text-stone-900">Dodaj pobyt do kalendarza</h2>
          <p className="mt-0.5 text-[11px] text-stone-600">
            Zapisz termin zameldowania (od 15:00) i wymeldowania (do 10:00) jako wydarzenie.
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={googleUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 text-xs font-semibold text-stone-800 shadow-2xs transition hover:border-emerald-700 hover:bg-emerald-50/40"
        >
          <span>Google Calendar</span>
          <ExternalLink className="h-3 w-3 text-stone-400" aria-hidden="true" />
        </a>

        <button
          type="button"
          onClick={handleDownloadIcs}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 text-xs font-semibold text-stone-800 shadow-2xs transition hover:border-emerald-700 hover:bg-emerald-50/40"
        >
          {downloaded ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              <span className="text-emerald-800">Pobrano plik .ics</span>
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
              <span>Apple / Outlook (.ics)</span>
            </>
          )}
        </button>

        <a
          href={outlookUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 text-xs font-semibold text-stone-800 shadow-2xs transition hover:border-emerald-700 hover:bg-emerald-50/40"
        >
          <span>Outlook.com</span>
          <ExternalLink className="h-3 w-3 text-stone-400" aria-hidden="true" />
        </a>
      </div>
    </div>
  )
}
