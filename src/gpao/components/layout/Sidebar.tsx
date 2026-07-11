'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, FileText, Layers, Calendar, ClipboardList,
  Shuffle, Activity, ShieldCheck, Package, Cpu, Users,
  AlertTriangle, ChevronRight, BarChart2, Settings,
  UserRoundCog
} from 'lucide-react';
import { ROLE_LABELS } from '@/gpao/lib/data';
import type { UserRole } from '@/gpao/types';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { href: '/gmao/gpao/dashboard', label: 'Tableau de Bord', icon: <LayoutDashboard size={16}/>, roles: ['responsable_production','responsable_qualite','administrateur_erp'] },
  { href: '/gmao/gpao/nomenclatures', label: 'Nomenclatures (BOM)', icon: <FileText size={16}/>, roles: ['responsable_production'] },
  { href: '/gmao/gpao/gammes', label: 'Gammes de Fabrication', icon: <Layers size={16}/>, roles: ['responsable_production'] },
  { href: '/gmao/gpao/planning', label: 'Planning / PDP / MRP', icon: <Calendar size={16}/>, roles: ['responsable_production','planificateur'] },
  { href: '/gmao/gpao/ordres-fabrication', label: 'Ordres de Fabrication', icon: <ClipboardList size={16}/>, roles: ['responsable_production','operateur_atelier'] },
  { href: '/gmao/gpao/ordonnancement', label: 'Ordonnancement', icon: <Shuffle size={16}/>, roles: ['planificateur'] },
  { href: '/gmao/gpao/capacite', label: 'Capacite / Centres charge', icon: <BarChart2 size={16}/>, roles: ['planificateur','administrateur_erp'] },
  { href: '/gmao/gpao/production', label: 'Saisie temps / TRS', icon: <Activity size={16}/>, roles: ['operateur_atelier'] },
  { href: '/gmao/gpao/main-doeuvre', label: 'Matieres / Main oeuvre', icon: <UserRoundCog size={16}/>, roles: ['operateur_atelier'] },
  { href: '/gmao/gpao/qualite', label: 'Qualite', icon: <ShieldCheck size={16}/>, roles: ['responsable_production','responsable_qualite'] },
  { href: '/gmao/gpao/stocks', label: 'Stocks', icon: <Package size={16}/>, roles: ['responsable_production'] },
  { href: '/gmao/gpao/anomalies', label: 'Non-conformites / Tracabilite', icon: <AlertTriangle size={16}/>, roles: ['responsable_qualite'] },
  { href: '/gmao/gpao/nomenclatures', label: 'Produits', icon: <Package size={16}/>, roles: ['administrateur_erp'] },
  { href: '/gmao/gpao/machines', label: 'Machines', icon: <Cpu size={16}/>, roles: ['administrateur_erp'] },
  { href: '/gmao/gpao/utilisateurs', label: 'Utilisateurs', icon: <Users size={16}/>, roles: ['administrateur_erp'] },
  { href: '/gmao/gpao/parametrage', label: 'Parametrage', icon: <Settings size={16}/>, roles: ['responsable_production','responsable_qualite','administrateur_erp'] },
];

interface SidebarProps { role: UserRole; userName: string; }

export default function Sidebar({ role, userName }: SidebarProps) {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter(n => n.roles.includes(role));

  return (
    <aside className="flex h-[calc(100vh-2rem)] w-60 flex-shrink-0 flex-col overflow-hidden rounded-2xl border border-[#1b2a6b]/15 bg-white shadow-xl transition-colors dark:border-[#1b2a6b]/20 dark:bg-[#0a1020]">
      <div className="border-b border-[#1b2a6b]/10 px-4 py-5 dark:border-[#1b2a6b]/20">
        <span className="inline-flex items-center rounded-full border border-[#1b2a6b]/30 bg-[#1b2a6b]/5 px-3 py-1 dark:border-[#c8202f]/30 dark:bg-[#c8202f]/10">
          <span className="font-mono text-sm font-bold tracking-widest text-[#c8202f]">GPAO</span>
        </span>
      </div>

      <div className="mx-3 mt-3 rounded-xl border border-[#1b2a6b]/10 bg-[#f0f4ff] px-3 py-3 dark:border-[#c8202f]/10 dark:bg-[#c8202f]/5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#c8202f]/10 text-xs font-bold text-[#c8202f]">
            {userName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{userName}</p>
            <p className="mt-0.5 truncate font-mono text-[10px] uppercase tracking-widest text-[#c8202f]">{ROLE_LABELS[role]}</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
        {items.map(item => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link key={item.href} href={item.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-mono text-sm transition-colors ${
                active
                  ? 'border-l-2 border-[#c8202f] bg-[#c8202f]/10 text-[#c8202f]'
                  : 'text-gray-500 hover:bg-[#c8202f]/5 hover:text-[#c8202f] dark:text-gray-400'
              }`}>
              <span className="flex-shrink-0">{item.icon}</span>
              <span className="flex-1 truncate">{item.label}</span>
              {active && <ChevronRight size={12}/>}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-[#1b2a6b]/10 px-4 py-3 dark:border-[#1b2a6b]/20">
        <Link href="/dashboard/admin" className="flex items-center gap-2 text-xs text-gray-500 transition-colors hover:text-[#c8202f] dark:text-gray-400">
          <ChevronRight size={12}/> Retour ERP
        </Link>
        <Link href="/gmao/gpao/portail" className="flex items-center gap-2 text-xs text-gray-500 transition-colors hover:text-[#c8202f] dark:text-gray-400">
          <ChevronRight size={12}/> Changer de profil
        </Link>
      </div>
    </aside>
  );
}
