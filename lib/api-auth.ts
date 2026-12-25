import { auth } from '@/lib/auth'
import { headers } from 'next/headers'

export type WarehouseRole = 'admin' | 'storekeeper'
export type WarehouseUser = {
  id: string
  name: string
  email: string
  role: WarehouseRole
}

export async function getWarehouseUser(): Promise<WarehouseUser | null> {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user) return null

    const user = session.user as typeof session.user & { role?: string }
    if (user.role !== 'admin' && user.role !== 'storekeeper') return null

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    }
  } catch {
    return null
  }
}
