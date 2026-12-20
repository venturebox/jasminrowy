'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function revalidatePublicGallery() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user || user.app_metadata?.role !== 'admin') {
    throw new Error('Brak uprawnień administratora.')
  }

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

  revalidatePath('/regulamin')
  revalidatePath('/polityka-prywatnosci')
  revalidatePath('/apartament/[slug]/rezerwacja', 'page')
}
