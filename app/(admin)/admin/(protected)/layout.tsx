import { requireAdmin } from '@/lib/admin-auth'
import AdminClient from '../admin-client'

export default async function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await requireAdmin()

  return (
    <>
      <AdminClient />
      <div className="hidden" aria-hidden="true">
        {children}
      </div>
    </>
  )
}
