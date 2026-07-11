'use client';
import Sidebar from '@/gpao/components/layout/Sidebar';
import { CURRENT_USER, ROLE_LABELS } from '@/gpao/lib/data';
import type { User, UserRole } from '@/gpao/types';
import { useEffect, useState } from 'react';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(CURRENT_USER);

  useEffect(() => {
    const storedRole = sessionStorage.getItem('gpao_role') as UserRole | null;
    const storedUser = sessionStorage.getItem('gpao_user');
    const theme = localStorage.getItem('gpao_theme') || 'light';
    document.documentElement.dataset.theme = theme;

    if (storedRole && ROLE_LABELS[storedRole]) {
      const parsedUser = storedUser ? JSON.parse(storedUser) : { prenom: 'ERP', nom: 'Admin' };
      setUser({
        id: parsedUser._id || parsedUser.id || storedRole,
        email: parsedUser.email || CURRENT_USER.email,
        role: storedRole,
        prenom: parsedUser.prenom,
        nom: parsedUser.nom,
      });
    }
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-[#f0f4ff] p-4 text-gray-900 transition-colors dark:bg-[#060d1f] dark:text-white">
      <Sidebar role={user.role} userName={`${user.prenom} ${user.nom}`}/>
      <main className="ml-4 flex-1 overflow-y-auto overflow-x-hidden">
        {children}
      </main>
    </div>
  );
}
