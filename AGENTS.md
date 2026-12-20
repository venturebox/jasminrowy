<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Admin UI Conventions

- **Right-Side Slide-Over Drawers (instead of centered modals):** All editing forms, detail inspectors, and range editors in the `/admin` panel (reservations, room rates, room/check-in blocks, guest details) MUST use a right-side slide-over drawer matching the pattern in `src/components/ReservationModal.tsx` (`fixed top-0 right-0 z-50 flex h-dvh w-full max-w-sm flex-col border-l border-stone-200 bg-white sm:w-96 lg:w-1/4 lg:min-w-[340px]`, GPU `translate3d` transition, and independent `bg-stone-950/30` backdrop). Do not use centered popup modals for admin editing flows.

## Data Persistence & Supabase Integration

- **Supabase as the Single Source of Truth:** All persistent application data, relations, and admin/booking mutations (reservations, guests, room types, physical units, daily rates, room blocks, photos, and gallery items) MUST be saved, linked, and integrated with Supabase (database tables with proper foreign keys, migrations under `supabase/migrations/`, RLS policies, and read/write sync in hooks/server helpers). Never leave new features as local-only React state or `localStorage`-only persistence without Supabase backing.
