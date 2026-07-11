'use client';
import { useEffect, useMemo, useState } from 'react';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { Btn, KpiCard, SectionHeader, StatusBadge } from '@/gpao/components/ui';
import { getPurchaseRequests, savePurchaseRequests, updatePurchaseRequestStatus } from '@/gpao/lib/purchaseRequestsStore';
import { nextSkuFromList } from '@/gpao/lib/sku';
import type { DemandeEquipement, Priorite, StatutDemandeEquipement, User, UserRole } from '@/gpao/types';
import { CheckCircle, ClipboardList, Clock, Plus, ShoppingCart, XCircle } from 'lucide-react';

const EMPTY_FORM = {
  equipement: '',
  machineCible: 'Non specifie',
  quantite: 1,
  coutEstime: 0,
  priorite: 'Moyenne' as Priorite,
  justification: '',
};

export default function DemandesEquipementPage() {
  const [demandes, setDemandes] = useState<DemandeEquipement[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [search, setSearch] = useState('');
  const [success, setSuccess] = useState('');
  const [role, setRole] = useState<UserRole>('responsable_production');
  const [user, setUser] = useState<User | null>(null);
  const [focusedRequestId, setFocusedRequestId] = useState('');
  const isAdmin = role === 'administrateur_erp';

  useEffect(() => {
    setDemandes(getPurchaseRequests());
    setRole((sessionStorage.getItem('gpao_role') as UserRole | null) || 'responsable_production');
    const storedUser = sessionStorage.getItem('gpao_user');
    setUser(storedUser ? JSON.parse(storedUser) as User : null);
    setFocusedRequestId(new URLSearchParams(window.location.search).get('focus') || '');
  }, []);

  useEffect(() => {
    if (!focusedRequestId) return;
    const timer = window.setTimeout(() => {
      document.getElementById(`demande-${focusedRequestId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [demandes.length, focusedRequestId, isAdmin]);

  const searchedDemandes = useMemo(() => {
    const source = isAdmin ? demandes : demandes.filter((d) => d.demandeurEmail === user?.email);
    const needle = search.trim().toLowerCase();
    if (!needle) return source;
    return source.filter((d) => [d.id, d.demandeur, d.equipement, d.machineCible, d.priorite, d.statut].join(' ').toLowerCase().includes(needle));
  }, [demandes, isAdmin, search, user?.email]);

  const visibleDemandes = useMemo(() => (
    isAdmin
      ? searchedDemandes.filter((d) => d.statut === 'En attente' || d.statut === 'En revue')
      : searchedDemandes
  ), [isAdmin, searchedDemandes]);

  const adminHistory = useMemo(() => (
    isAdmin
      ? searchedDemandes.filter((d) => d.statut === 'Acceptée' || d.statut === 'Refusée')
      : []
  ), [isAdmin, searchedDemandes]);

  const stats = useMemo(() => ({
    attente: searchedDemandes.filter((d) => d.statut === 'En attente').length,
    revue: searchedDemandes.filter((d) => d.statut === 'En revue').length,
    acceptees: searchedDemandes.filter((d) => d.statut === 'Acceptée').length,
    refusees: searchedDemandes.filter((d) => d.statut === 'Refusée').length,
  }), [searchedDemandes]);

  function flash(message: string) {
    setSuccess(message);
    setTimeout(() => setSuccess(''), 3500);
  }

  function refresh() {
    setDemandes(getPurchaseRequests());
    flash('Demandes actualisees.');
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.equipement.trim()) return;
    const demandeur = user ? `${user.prenom} ${user.nom}` : 'Utilisateur';
    const newRequest: DemandeEquipement = {
      id: nextSkuFromList('REQ', demandes.map((demande) => demande.id)),
      demandeur,
      demandeurEmail: user?.email,
      ...form,
      statut: 'En attente',
      dateDemande: new Date().toISOString().slice(0, 10),
    };
    const next = [newRequest, ...demandes];
    setDemandes(next);
    savePurchaseRequests(next);
    setForm(EMPTY_FORM);
    flash("Requete envoyee. L'administrateur la verra dans ses notifications.");
  }

  function setStatus(id: string, statut: StatutDemandeEquipement) {
    const next = updatePurchaseRequestStatus(id, statut);
    setDemandes(next);
    flash(statut === 'Acceptée' ? "Demande acceptee. L'utilisateur sera notifie." : statut === 'Refusée' ? "Demande refusee. L'utilisateur sera notifie." : 'Demande mise en revue.');
  }

  return (
    <AppLayout>
      <Header
        title="Demandes d'achat equipement"
        subtitle={isAdmin ? 'Revue admin, acceptation ou refus' : 'Envoyer une requete materiel a acheter'}
        searchValue={search}
        onSearch={setSearch}
        onRefresh={refresh}
      />
      <div className="p-6 space-y-6">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <KpiCard title="En attente" value={stats.attente} icon={<Clock size={16}/>} color="#f59e0b"/>
          <KpiCard title="En revue" value={stats.revue} icon={<ClipboardList size={16}/>} color="#2563eb"/>
          <KpiCard title="Acceptees" value={stats.acceptees} icon={<CheckCircle size={16}/>} color="#10b981"/>
          <KpiCard title="Refusees" value={stats.refusees} icon={<XCircle size={16}/>} color="#ef4444"/>
        </div>

        <div className={isAdmin ? 'grid gap-4' : 'grid gap-4 lg:grid-cols-[.85fr_1.15fr]'}>
          {!isAdmin && (
            <div className="card p-4">
              <SectionHeader title="Nouvelle requete d'achat"/>
              <form onSubmit={submit} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs text-gray-500">Demandeur</label>
                  <input value={user ? `${user.prenom} ${user.nom}` : ''} readOnly className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm outline-none"/>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-gray-500">Equipement demande</label>
                  <input value={form.equipement} onChange={(e) => setForm({ ...form, equipement: e.target.value })} placeholder="Ex: capteur IoT, outillage, moteur..." className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
                </div>
                <div>
                  <div>
                    <label className="mb-1 block text-xs text-gray-500">Priorite</label>
                    <select value={form.priorite} onChange={(e) => setForm({ ...form, priorite: e.target.value as Priorite })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400">
                      <option>Moyenne</option>
                      <option>Élevée</option>
                      <option>Critique</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input type="number" min={1} value={form.quantite} onChange={(e) => setForm({ ...form, quantite: Number(e.target.value) })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none"/>
                  <input type="number" min={0} value={form.coutEstime} onChange={(e) => setForm({ ...form, coutEstime: Number(e.target.value) })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none"/>
                </div>
                <textarea value={form.justification} onChange={(e) => setForm({ ...form, justification: e.target.value })} rows={4} placeholder="Justification" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none"/>
                <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700">
                  <Plus size={14}/> Envoyer en attente revue
                </button>
              </form>
            </div>
          )}

          <div className="card p-4">
            <SectionHeader title={isAdmin ? 'File de revue achat' : 'Historique de mes demandes'}/>
            <div className="space-y-3">
              {visibleDemandes.map((demande) => (
                <div
                  key={demande.id}
                  id={`demande-${demande.id}`}
                  className={`rounded-xl border p-4 transition-all ${focusedRequestId === demande.id ? 'border-blue-400 bg-blue-50/50 ring-2 ring-blue-300' : 'border-blue-100 bg-white'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <ShoppingCart size={15} className="text-blue-600"/>
                        <p className="text-sm font-bold text-gray-800">{demande.id} - {demande.equipement}</p>
                      </div>
                      <p className="mt-1 text-xs text-gray-500">{demande.demandeur} | {demande.machineCible} | {demande.dateDemande}</p>
                    </div>
                    <div className="flex gap-2">
                      <StatusBadge status={demande.priorite}/>
                      <StatusBadge status={demande.statut}/>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-gray-600">{demande.justification}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-gray-50 p-2"><span className="text-gray-400">Quantite</span><p className="font-bold">{demande.quantite}</p></div>
                    <div className="rounded-lg bg-gray-50 p-2"><span className="text-gray-400">Cout</span><p className="font-bold">{demande.coutEstime} TND</p></div>
                    <div className="rounded-lg bg-gray-50 p-2"><span className="text-gray-400">Total</span><p className="font-bold">{demande.coutEstime * demande.quantite} TND</p></div>
                  </div>
                  {isAdmin && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Btn variant="secondary" small onClick={() => setStatus(demande.id, 'En revue')}>Pending / En revue</Btn>
                      <Btn variant="primary" small onClick={() => setStatus(demande.id, 'Acceptée')}><CheckCircle size={12}/> Accepted</Btn>
                      <Btn variant="danger" small onClick={() => setStatus(demande.id, 'Refusée')}><XCircle size={12}/> Declined</Btn>
                    </div>
                  )}
                </div>
              ))}
              {visibleDemandes.length === 0 && <div className="rounded-xl border border-blue-100 bg-white p-8 text-center text-sm text-gray-400">Aucune demande trouvee.</div>}
            </div>
          </div>

          {isAdmin && (
            <div className="card p-4">
              <SectionHeader title="Historique decisions admin"/>
              <div className="space-y-3">
                {adminHistory.map((demande) => (
                  <div
                    key={demande.id}
                    id={`demande-${demande.id}`}
                    className={`rounded-xl border p-4 transition-all ${focusedRequestId === demande.id ? 'border-blue-400 bg-blue-50/50 ring-2 ring-blue-300' : 'border-blue-100 bg-white'}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <ShoppingCart size={15} className="text-blue-600"/>
                          <p className="text-sm font-bold text-gray-800">{demande.id} - {demande.equipement}</p>
                        </div>
                        <p className="mt-1 text-xs text-gray-500">{demande.demandeur} | {demande.machineCible} | {demande.dateDemande}</p>
                      </div>
                      <div className="flex gap-2">
                        <StatusBadge status={demande.priorite}/>
                        <StatusBadge status={demande.statut}/>
                      </div>
                    </div>
                    <p className="mt-3 text-xs text-gray-600">{demande.justification}</p>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-lg bg-gray-50 p-2"><span className="text-gray-400">Quantite</span><p className="font-bold">{demande.quantite}</p></div>
                      <div className="rounded-lg bg-gray-50 p-2"><span className="text-gray-400">Cout</span><p className="font-bold">{demande.coutEstime} TND</p></div>
                      <div className="rounded-lg bg-gray-50 p-2"><span className="text-gray-400">Total</span><p className="font-bold">{demande.coutEstime * demande.quantite} TND</p></div>
                    </div>
                  </div>
                ))}
                {adminHistory.length === 0 && <div className="rounded-xl border border-blue-100 bg-white p-8 text-center text-sm text-gray-400">Aucune decision dans l'historique.</div>}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
