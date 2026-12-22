import { BrandLogo } from '@/components/site-header'

export default function ApartmentBookingLoading() {
  return (
    <main className="min-h-screen bg-[#FCFAF6] text-[#17231C]">
      <header className="border-b border-[#e7e3da] bg-white/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <BrandLogo />
          <div className="h-5 w-44 animate-pulse rounded bg-stone-200/70" />
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 pb-16 pt-8 sm:px-8">
        <div className="h-4 w-44 animate-pulse rounded bg-stone-200/70" />
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="h-[520px] animate-pulse rounded-2xl border border-stone-200/80 bg-white" />
          <div className="h-[380px] animate-pulse rounded-2xl border border-stone-200/80 bg-white" />
        </div>
      </div>
    </main>
  )
}
