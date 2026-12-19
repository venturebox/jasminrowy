import type { Metadata } from 'next'
import '@/src/index.css'

export const metadata: Metadata = {
  title: 'Jaśminowy — Harmonogram wynajmu',
  robots: { index: false, follow: false },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <body className="bg-stone-50 text-stone-900 antialiased selection:bg-emerald-100 selection:text-emerald-900">
        <div id="root">{children}</div>
      </body>
    </html>
  )
}
