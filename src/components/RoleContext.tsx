'use client'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Role } from '@/data/gmao'

interface RoleCtx { role: Role; setRole: (r: Role) => void }
const Ctx = createContext<RoleCtx>({ role: 'manager', setRole: () => {} })

function mapErpRoleToGmao(role?: string): Role {
  if (role === 'ADMIN') return 'admin'
  if (role === 'MAINTENANCE_MANAGER' || role === 'PRODUCTION_MANAGER') return 'manager'
  return 'technician'
}

export function RoleProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<Role>('manager')

  useEffect(() => {
    try {
      const saved = localStorage.getItem('gmao-role') as Role | null
      if (saved && ['admin', 'manager', 'technician'].includes(saved)) {
        setRoleState(saved)
        return
      }

      const erpUserRaw = sessionStorage.getItem('user')
      if (erpUserRaw) {
        const erpUser = JSON.parse(erpUserRaw) as { role?: string }
        const mappedRole = mapErpRoleToGmao(erpUser.role)
        setRoleState(mappedRole)
        localStorage.setItem('gmao-role', mappedRole)
      }
    } catch {}
  }, [])

  const setRole = useCallback((r: Role) => {
    setRoleState(r)
    try { localStorage.setItem('gmao-role', r) } catch {}
  }, [])

  return <Ctx.Provider value={{ role, setRole }}>{children}</Ctx.Provider>
}

export const useRole = () => useContext(Ctx)
