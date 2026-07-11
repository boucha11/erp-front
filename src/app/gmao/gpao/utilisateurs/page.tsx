'use client';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { KpiCard, Btn, SectionHeader } from '@/gpao/components/ui';
import { Users, Plus, Shield, Edit, Trash2, Key, X, Power } from 'lucide-react';
import { ROLE_LABELS, ROLE_COLORS } from '@/gpao/lib/data';
import { AppUser, generatePassword, getStoredUsers, ROLE_OPTIONS, saveStoredUsers } from '@/gpao/lib/usersStore';
import { clsx } from 'clsx';
import type { UserRole } from '@/gpao/types';

const PROFILE_MODULES = [
  { role: 'responsable_production' as UserRole, count: 8, modules: 'Nomenclatures, Gammes, Planning, OF, Qualite, Stocks' },
  { role: 'planificateur' as UserRole, count: 6, modules: 'PDP, MRP, Ordonnancement, Capacite' },
  { role: 'operateur_atelier' as UserRole, count: 5, modules: 'OF, Saisie temps, TRS, Matieres' },
  { role: 'responsable_qualite' as UserRole, count: 4, modules: 'Controle qualite, Non-conformites, Tracabilite' },
  { role: 'administrateur_erp' as UserRole, count: 5, modules: 'Produits, Centres de charge, Machines, Utilisateurs' },
];

type ModalState =
  | { type: 'add' }
  | { type: 'edit'; user: AppUser }
  | { type: 'password'; user: AppUser }
  | null;

const emptyUser: AppUser = {
  id: '',
  nom: '',
  prenom: '',
  email: '',
  role: 'operateur_atelier',
  password: '',
  active: true,
};

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 px-4">
      <div className="w-full max-w-xl rounded-lg bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-blue-100 px-5 py-4">
          <h3 className="text-sm font-bold text-navy-700">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
            <X size={16}/>
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export default function UtilisateursPage() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [modal, setModal] = useState<ModalState>(null);
  const [draft, setDraft] = useState<AppUser>(emptyUser);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [generatedAccess, setGeneratedAccess] = useState<{ email: string; password: string } | null>(null);

  useEffect(() => {
    setUsers(getStoredUsers());
  }, []);

  const activeCount = useMemo(() => users.filter((u) => u.active).length, [users]);
  const roleCount = useMemo(() => new Set(users.map((u) => u.role)).size, [users]);

  function persist(nextUsers: AppUser[], message: string) {
    setUsers(nextUsers);
    saveStoredUsers(nextUsers);
    setSuccess(message);
    setError('');
    setTimeout(() => setSuccess(''), 3000);
  }

  function openAdd() {
    setDraft({ ...emptyUser, id: `u${Date.now()}`, role: 'operateur_atelier', password: '' });
    setGeneratedAccess(null);
    setModal({ type: 'add' });
  }

  function openEdit(user: AppUser) {
    setDraft(user);
    setModal({ type: 'edit', user });
  }

  function openPassword(user: AppUser) {
    setDraft({ ...user, password: '' });
    setModal({ type: 'password', user });
  }

  function submitUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.email.includes('@')) {
      setError('Email invalide.');
      return;
    }
    const exists = users.some((u) => u.email.toLowerCase() === draft.email.toLowerCase() && u.id !== draft.id);
    if (exists) {
      setError('Cette adresse email existe deja.');
      return;
    }
    if (modal?.type === 'edit') {
      persist(users.map((u) => u.id === draft.id ? { ...u, ...draft, password: u.password } : u), 'Utilisateur modifie avec succes.');
    } else {
      const password = generatePassword();
      const createdUser: AppUser = { ...draft, password, active: true, createdAt: new Date().toISOString(), passwordRevealed: true };
      persist([...users, createdUser], 'Utilisateur ajoute. Mot de passe genere automatiquement.');
      setGeneratedAccess({ email: createdUser.email, password });
    }
    setModal(null);
  }

  function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.password.length < 6) {
      setError('Mot de passe minimum 6 caracteres.');
      return;
    }
    persist(users.map((u) => u.id === draft.id ? { ...u, password: draft.password } : u), 'Mot de passe change avec succes.');
    setModal(null);
  }

  function toggleActive(user: AppUser) {
    persist(users.map((u) => u.id === user.id ? { ...u, active: !u.active } : u), user.active ? 'Utilisateur desactive.' : 'Utilisateur active.');
  }

  function deleteUser(user: AppUser) {
    if (window.confirm(`Supprimer ${user.prenom} ${user.nom} ?`)) {
      persist(users.filter((u) => u.id !== user.id), 'Utilisateur supprime avec succes.');
    }
  }

  return (
    <AppLayout>
      <Header title="Gestion Utilisateurs & Droits" subtitle="Profils selon cahier de charge ERP Industriel v3.0"/>
      <div className="p-6 space-y-6">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}
        {generatedAccess && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-bold">Mot de passe affiche une seule fois</p>
                <p className="mt-1">Email: <span className="font-mono font-bold">{generatedAccess.email}</span></p>
                <p>Mot de passe: <span className="font-mono font-bold">{generatedAccess.password}</span></p>
                <p className="mt-1 text-xs text-blue-600">Le compte reste actif. S'il n'est jamais utilise apres 3 jours, il devient non actif.</p>
              </div>
              <button onClick={() => setGeneratedAccess(null)} className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-blue-700">Masquer</button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <KpiCard title="Total utilisateurs" value={users.length} icon={<Users size={16}/>} color="#1a3a5c"/>
          <KpiCard title="Profils actifs" value={roleCount} icon={<Shield size={16}/>} color="#10b981" subtitle="Roles configures"/>
          <KpiCard title="Connexions aujourd'hui" value={users.filter((u) => u.lastLogin?.includes(new Date().toLocaleDateString('fr-FR'))).length} icon={<Key size={16}/>} color="#2563eb"/>
          <KpiCard title="Sessions actives" value={activeCount} icon={<Users size={16}/>} color="#7c3aed"/>
        </div>

        <div className="card p-4">
          <SectionHeader title="Comptes Utilisateurs"
            action={<Btn variant="primary" small onClick={openAdd}><Plus size={12}/> Nouvel utilisateur</Btn>}/>
          <div className="mb-3 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700">
            Roles disponibles: Responsable Production, Planificateur, Operateur Atelier, Responsable Qualite, Administrateur ERP. Le mot de passe est cree automatiquement et affiche une seule fois.
          </div>
          <div className="overflow-x-auto rounded-xl border border-blue-100">
            <table className="data-table">
              <thead>
                <tr><th>Utilisateur</th><th>Email</th><th>Acces</th><th>Profil / Role</th><th>Derniere connexion</th><th>Statut</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white" style={{background:'#2d5a9e'}}>
                          {u.prenom.charAt(0)}
                        </div>
                        <span className="font-medium">{u.prenom} {u.nom}</span>
                      </div>
                    </td>
                    <td><span className="text-xs text-gray-500">{u.email}</span></td>
                    <td><span className="text-xs font-semibold text-gray-500">Mot de passe masque</span></td>
                    <td>
                      <span className={clsx('rounded px-2 py-0.5 text-xs font-semibold', ROLE_COLORS[u.role])}>
                        {ROLE_LABELS[u.role]}
                      </span>
                    </td>
                    <td><span className="text-xs text-gray-400">{u.lastLogin || '-'}</span></td>
                    <td><span className={`text-xs font-semibold ${u.active ? 'text-green-600' : 'text-red-600'}`}>{u.active ? 'Actif' : 'Desactive'}</span></td>
                    <td>
                      <div className="flex gap-1">
                        <Btn variant="secondary" small onClick={() => openEdit(u)}><Edit size={11}/></Btn>
                        <Btn variant="secondary" small onClick={() => openPassword(u)}><Key size={11}/></Btn>
                        <Btn variant="secondary" small onClick={() => toggleActive(u)}><Power size={11}/></Btn>
                        <Btn variant="danger" small onClick={() => deleteUser(u)}><Trash2 size={11}/></Btn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-4">
          <SectionHeader title="Profils et modules accessibles"/>
          <div className="overflow-x-auto rounded-xl border border-blue-100">
            <table className="w-full text-xs">
              <thead>
                <tr style={{background:'#1a3a5c'}}>
                  <th className="px-3 py-2 text-left font-semibold text-white">Profil Utilisateur</th>
                  <th className="px-3 py-2 text-center font-semibold text-white">Nb Fonctionnalites</th>
                  <th className="px-3 py-2 text-left font-semibold text-white">Modules Accessibles</th>
                </tr>
              </thead>
              <tbody>
                {PROFILE_MODULES.map((profile, i) => (
                  <tr key={profile.role} className={i % 2 === 0 ? 'bg-blue-50/40' : 'bg-white'}>
                    <td className="px-3 py-2 font-semibold text-gray-800">{ROLE_LABELS[profile.role]}</td>
                    <td className="px-3 py-2 text-center font-bold text-blue-700">{profile.count}</td>
                    <td className="px-3 py-2 text-gray-700">{profile.modules}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="border-t bg-gray-50 px-3 py-2 text-xs text-gray-400">
              Document confidentiel - ERP Industriel v3.0
            </div>
          </div>
        </div>
      </div>

      {(modal?.type === 'add' || modal?.type === 'edit') && (
        <Modal title={modal.type === 'add' ? 'Nouvel utilisateur' : 'Modifier utilisateur'} onClose={() => setModal(null)}>
          <form onSubmit={submitUser} className="grid grid-cols-2 gap-3">
            <input required placeholder="Prenom" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draft.prenom} onChange={(e) => setDraft({ ...draft, prenom: e.target.value })}/>
            <input required placeholder="Nom" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draft.nom} onChange={(e) => setDraft({ ...draft, nom: e.target.value })}/>
            <input required type="email" placeholder="Adresse email" className="col-span-2 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })}/>
            {modal.type === 'add' && (
              <div className="col-span-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700">
                Le mot de passe sera genere automatiquement et affiche une seule fois apres creation.
              </div>
            )}
            <select className="col-span-2 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as UserRole })}>
              {ROLE_OPTIONS.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}
            </select>
            <button className="col-span-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white">
              {modal.type === 'add' ? 'Ajouter utilisateur' : 'Enregistrer modification'}
            </button>
          </form>
        </Modal>
      )}

      {modal?.type === 'password' && (
        <Modal title={`Mot de passe - ${modal.user.prenom} ${modal.user.nom}`} onClose={() => setModal(null)}>
          <form onSubmit={submitPassword} className="grid gap-3">
            <input required type="text" placeholder="Nouveau mot de passe" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draft.password} onChange={(e) => setDraft({ ...draft, password: e.target.value })}/>
            <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white">Changer mot de passe</button>
          </form>
        </Modal>
      )}
    </AppLayout>
  );
}
