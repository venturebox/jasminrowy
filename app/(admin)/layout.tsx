import type { Metadata } from 'next'
import '@/src/index.css'

export const metadata: Metadata = {
  title: 'Jaśmin Rowy — Panel admina',
  robots: { index: false, follow: false },
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <body className="bg-stone-50 text-stone-900 antialiased">
        <div id="root">{children}</div>
      </body>
    </html>
  )
}
