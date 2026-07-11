'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Factory, ChevronRight, Lock, UserRound, ShieldCheck, AlertCircle } from 'lucide-react';
import { gmaoApi, type BackendUser } from '@/gpao/lib/api';
import { authenticateLocalUser, ROLE_HOME } from '@/gpao/lib/usersStore';
import type { UserRole } from '@/gpao/types';

const PROFILES: Array<{
  role: UserRole;
  label: string;
  initials: string;
  color: string;
  desc: string;
  modules: number;
  user: { prenom: string; nom: string };
}> = [
  {
    role: 'responsable_production',
    label: 'Responsable Production',
    initials: 'RP',
    color: '#1a3a5c',
    desc: 'Nomenclatures, Gammes, Planning, OF, Qualite, Stocks',
    modules: 8,
    user: { prenom: 'Karim', nom: 'Benali' },
  },
  {
    role: 'planificateur',
    label: 'Planificateur',
    initials: 'PL',
    color: '#2563eb',
    desc: 'PDP, MRP, Ordonnancement, Capacite',
    modules: 6,
    user: { prenom: 'Sami', nom: 'Mansouri' },
  },
  {
    role: 'operateur_atelier',
    label: 'Operateur Atelier',
    initials: 'OA',
    color: '#10b981',
    desc: 'OF, Saisie temps, TRS, Matieres',
    modules: 5,
    user: { prenom: 'Mohamed', nom: 'Hamdi' },
  },
  {
    role: 'responsable_qualite',
    label: 'Responsable Qualite',
    initials: 'RQ',
    color: '#f59e0b',
    desc: 'Controle qualite, non-conformites, tracabilite',
    modules: 4,
    user: { prenom: 'Fatma', nom: 'Saidi' },
  },
  {
    role: 'administrateur_erp',
    label: 'Administrateur ERP',
    initials: 'AD',
    color: '#7c3aed',
    desc: 'Produits, Centres de charge, Machines, Utilisateurs',
    modules: 5,
    user: { prenom: 'ERP', nom: 'Admin' },
  },
];

export default function PortailPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function enter(profile: typeof PROFILES[number]) {
    const role = 'role' in profile ? profile.role : 'responsable_production';
    const user = 'user' in profile ? profile.user : { prenom: 'ERP', nom: 'Admin' };
    sessionStorage.setItem('gpao_role', role);
    sessionStorage.setItem('gpao_user', JSON.stringify(user));
    router.push(ROLE_HOME[role] || '/gmao/gpao/dashboard');
  }

  function enterBackend(user: BackendUser, accessToken: string, refreshToken: string) {
    sessionStorage.setItem('gmao_access_token', accessToken);
    sessionStorage.setItem('gmao_refresh_token', refreshToken);
    sessionStorage.setItem('gmao_backend_user', JSON.stringify(user));
    sessionStorage.setItem('gpao_role', user.role);
    sessionStorage.setItem('gpao_user', JSON.stringify(user));
    router.push('/gmao/gpao/dashboard');
  }

  function enterLocalUser(user: ReturnType<typeof authenticateLocalUser>) {
    if (!user) return;
    sessionStorage.removeItem('gmao_access_token');
    sessionStorage.removeItem('gmao_refresh_token');
    sessionStorage.setItem('gpao_role', user.role);
    sessionStorage.setItem('gpao_user', JSON.stringify(user));
    router.push(ROLE_HOME[user.role] || '/gmao/gpao/dashboard');
  }

  async function loginAdmin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const localUser = authenticateLocalUser(email.trim(), password);
      if (localUser) {
        enterLocalUser(localUser);
        return;
      }
      const result = await gmaoApi.login(email.trim(), password);
      setError('');
      enterBackend(result.user, result.accessToken, result.refreshToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion backend impossible.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen overflow-hidden bg-[#111827] text-white">
      <div className="pointer-events-none absolute inset-0 opacity-40" style={{
        background:
          'radial-gradient(circle at 20% 15%, rgba(59,130,246,.45), transparent 28%), radial-gradient(circle at 80% 8%, rgba(16,185,129,.28), transparent 24%), linear-gradient(135deg, #0b1220 0%, #142d47 55%, #111827 100%)'
      }}/>
      <div className="relative z-10 min-h-screen px-6 py-8 flex flex-col">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-blue-500 shadow-lg shadow-blue-950/40">
              <Factory size={26} />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-wide">Gestion Production</h1>
              <p className="text-sm text-blue-200">Portail production, machines, main d'oeuvre, qualite et stocks</p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-blue-100">
            <ShieldCheck size={14}/> Session securisee
          </div>
        </header>

        <main className="grid lg:grid-cols-[1.15fr_.85fr] gap-6 flex-1 items-center py-8">
          <section>
            <p className="text-blue-200 text-sm mb-4">Choisir un profil rapide</p>
            <div className="grid sm:grid-cols-2 gap-4 max-w-3xl">
              {PROFILES.map((p) => (
                <button key={p.role} onClick={() => enter(p)}
                  className="group text-left rounded-xl border border-white/12 bg-white/8 p-5 backdrop-blur hover:bg-white/14 hover:border-white/30 transition-all">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-lg flex items-center justify-center text-white font-bold shadow-lg group-hover:scale-105 transition-transform"
                      style={{ background: p.color }}>
                      {p.initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">{p.label}</p>
                      <p className="text-xs leading-relaxed text-blue-200 mt-1">{p.desc}</p>
                      <div className="mt-4 flex items-center justify-between">
                        <span className="text-xs rounded-full bg-white/10 px-2 py-1 text-blue-100">{p.modules} modules</span>
                        <span className="flex items-center gap-1 text-xs text-blue-200">Entrer <ChevronRight size={13}/></span>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-white/15 bg-white/95 text-gray-900 shadow-2xl shadow-black/30">
            <div className="border-b border-gray-200 p-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-red-600 text-white flex items-center justify-center">
                  <Lock size={20}/>
                </div>
                <div>
                  <h2 className="font-black text-[#142d47]">Compte utilisateur</h2>
                  <p className="text-xs text-gray-500">Connexion par adresse email et mot de passe</p>
                </div>
              </div>
            </div>
            <form onSubmit={loginAdmin} className="p-5 space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-1">Email</label>
                <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 focus-within:border-blue-400">
                  <UserRound size={15} className="text-gray-400"/>
                  <input value={email} onChange={(e) => setEmail(e.target.value)}
                    placeholder="f.saidi@erp.com"
                    className="w-full bg-transparent outline-none text-sm" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-1">Mot de passe</label>
                <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 focus-within:border-blue-400">
                  <Lock size={15} className="text-gray-400"/>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="Qualite@2025!"
                    className="w-full bg-transparent outline-none text-sm" />
                </div>
              </div>
              {error && (
                <div className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  <AlertCircle size={14}/>{error}
                </div>
              )}
              <button disabled={loading}
                className="w-full rounded-lg bg-[#142d47] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#1a3a5c] transition-colors disabled:opacity-60">
                {loading ? 'Connexion...' : "Entrer a l'interface"}
              </button>
            </form>
          </section>
        </main>
      </div>
    </div>
  );
}
