import type { Metadata } from 'next'
import ContactPageView from '@/components/contact-page-view'

export const metadata: Metadata = {
  title: 'Kontakt | Apartamenty Jaśmin Rowy',
  description:
    'Skontaktuj się z Pensjonatem Jaśmin w Rowach — formularz kontaktowy i dane recepcji.',
}

export default function KontaktPage() {
  return <ContactPageView />
}
