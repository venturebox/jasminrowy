import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { LoginForm } from './login-form'

export default async function AdminLoginPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user && user.app_metadata?.role === 'admin') {
    redirect('/admin')
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-4 py-10">
      <LoginForm />
    </main>
  )
}
