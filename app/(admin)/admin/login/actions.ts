'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

const ADMIN_LOGIN = 'Jasmin1122'
const ADMIN_EMAIL = 'jasmin1122@admin.jasminrowy.pl'

export interface LoginActionState {
  error: string | null
}

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const login = String(formData.get('login') ?? '').trim()
  const password = String(formData.get('password') ?? '')

  if (login !== ADMIN_LOGIN || !password) {
    return { error: 'Nieprawidłowy login lub hasło.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({
    email: ADMIN_EMAIL,
    password,
  })

  if (error) {
    return { error: 'Nieprawidłowy login lub hasło.' }
  }

  redirect('/admin')
}

export async function logoutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/admin/login')
}
