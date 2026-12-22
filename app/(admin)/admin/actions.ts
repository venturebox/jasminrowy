'use server'

import { revalidatePath, revalidateTag } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function revalidatePublicGallery() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user || user.app_metadata?.role !== 'admin') {
    throw new Error('Brak uprawnień administratora.')
  }

  revalidateTag('public-gallery', { expire: 0 })
  revalidateTag('public-rooms', { expire: 0 })
  revalidatePath('/')
  revalidatePath('/apartament/[slug]', 'page')
  revalidatePath('/apartament/[slug]/rezerwacja', 'page')
}

export async function revalidatePublicLegalPages() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user || user.app_metadata?.role !== 'admin') {
    throw new Error('Brak uprawnień administratora.')
  }

  revalidateTag('public-legal', { expire: 0 })
  revalidatePath('/regulamin')
  revalidatePath('/polityka-prywatnosci')
  revalidatePath('/apartament/[slug]/rezerwacja', 'page')
}
