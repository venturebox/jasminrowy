'use client'

import dynamic from 'next/dynamic'
import { Suspense } from 'react'

const App = dynamic(() => import('@/src/App'), { ssr: false })

export default function AdminClient() {
  return (
    <Suspense fallback={null}>
      <App />
    </Suspense>
  )
}
