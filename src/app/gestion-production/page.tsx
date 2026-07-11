'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function GestionProductionAdminEntry() {
  const router = useRouter()

  useEffect(() => {
    sessionStorage.setItem('gpao_role', 'administrateur_erp')
    sessionStorage.setItem('gpao_user', JSON.stringify({
      id: 'admin-gpao',
      prenom: 'Admin',
      nom: 'GPAO',
      email: 'admin@erp.com',
      role: 'administrateur_erp',
    }))
    router.replace('/gmao/gpao/dashboard')
  }, [router])

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0d1b2a] text-white">
      <div className="rounded-xl border border-white/10 bg-white/10 px-6 py-5 text-center shadow-xl">
        <p className="text-sm font-bold uppercase tracking-wide text-blue-200">Gestion Production</p>
        <h1 className="mt-2 text-2xl font-black">Ouverture interface Administrateur ERP</h1>
      </div>
    </main>
  )
}
