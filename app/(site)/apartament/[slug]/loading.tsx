import { BrandLogo } from '@/components/site-header'

export default function ApartmentLoading() {
  return (
    <main className="apartment-page min-h-screen bg-background text-foreground">
      <header className="apartment-header">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <BrandLogo />
          <div className="h-11 w-40 animate-pulse rounded-full bg-stone-200/70" />
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 pb-16 pt-7 sm:px-8 sm:pb-20 sm:pt-10">
        <div className="h-4 w-40 animate-pulse rounded bg-stone-200/70" />

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2.5">
            <div className="h-3 w-44 animate-pulse rounded bg-stone-200/70" />
            <div className="h-9 w-72 animate-pulse rounded-lg bg-stone-200/80" />
            <div className="h-4 w-80 max-w-full animate-pulse rounded bg-stone-200/60" />
          </div>
          <div className="h-8 w-36 animate-pulse rounded-full bg-stone-200/70" />
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            <div className="aspect-[16/10] w-full animate-pulse rounded-2xl bg-stone-200/70" />
            <div className="grid grid-cols-3 gap-3">
              <div className="aspect-[16/10] animate-pulse rounded-xl bg-stone-200/60" />
              <div className="aspect-[16/10] animate-pulse rounded-xl bg-stone-200/60" />
              <div className="aspect-[16/10] animate-pulse rounded-xl bg-stone-200/60" />
            </div>
          </div>
          <div className="h-[420px] animate-pulse rounded-2xl border border-stone-200/80 bg-stone-100/70" />
        </div>
      </div>
    </main>
  )
}
