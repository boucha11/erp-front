'use client';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { StatusBadge, ProgressBar, Btn, KpiCard, DataTable } from '@/gpao/components/ui';
import { Plus, ClipboardList, CheckCircle, Clock, AlertCircle, X, Trash2, MoreVertical, Eye, Pencil, Check } from 'lucide-react';
import { NOMENCLATURES, ORDRES_FABRICATION } from '@/gpao/lib/data';
import { nextSkuFromList } from '@/gpao/lib/sku';
import { FormEvent, MouseEvent, useEffect, useMemo, useState } from 'react';
import type { Nomenclature, OrdreFabrication } from '@/gpao/types';

const STORAGE_KEY = 'gpao_ordres_fabrication';
const BOM_STORAGE_KEY = 'gpao_nomenclatures';
const DATA_EVENT = 'gpao_planning_data_changed';
const STATUTS = ['Tous', 'En attente', 'En cours'] as const;

type ModalState =
  | { type: 'create' }
  | { type: 'view'; order: OrdreFabrication }
  | { type: 'edit'; order: OrdreFabrication }
  | null;

const today = new Date().toISOString().slice(0, 10);

const emptyOrder: OrdreFabrication = {
  idOF: '',
  produit: '',
  dateCreation: today,
  dateDebut: today,
  dateFin: today,
  quantite: 1,
  statut: 'En attente',
  avancement: 0,
  coutStandard: 0,
  coutReel: 0,
};

function uniqueProducts(boms: Nomenclature[]) {
  return Array.from(new Set(boms.map((bom) => bom.produit).filter(Boolean)));
}

function normalizeOrder(order: OrdreFabrication): OrdreFabrication {
  const statut = order.statut === 'En cours' ? 'En cours' : 'En attente';
  return {
    ...order,
    statut,
    avancement: statut === 'En cours' ? Math.max(order.avancement || 1, 1) : 0,
    coutReel: order.coutReel || 0,
    coutStandard: order.coutStandard || 0,
  };
}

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

export default function OrdresFabricationPage() {
  const [orders, setOrders] = useState<OrdreFabrication[]>(ORDRES_FABRICATION.map(normalizeOrder));
  const [bomProducts, setBomProducts] = useState(uniqueProducts(NOMENCLATURES));
  const [filtre, setFiltre] = useState<(typeof STATUTS)[number]>('Tous');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<ModalState>(null);
  const [draft, setDraft] = useState<OrdreFabrication>(emptyOrder);
  const [success, setSuccess] = useState('');
  const [actionMenu, setActionMenu] = useState<{ order: OrdreFabrication; x: number; y: number } | null>(null);

  useEffect(() => {
    const storedBoms = localStorage.getItem(BOM_STORAGE_KEY);
    if (storedBoms) {
      try {
        setBomProducts(uniqueProducts(JSON.parse(storedBoms) as Nomenclature[]));
      } catch {
        localStorage.removeItem(BOM_STORAGE_KEY);
      }
    }

    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const normalized = (JSON.parse(stored) as OrdreFabrication[]).map(normalizeOrder);
        setOrders(normalized);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, []);

  function flash(message: string) {
    setSuccess(message);
    setTimeout(() => setSuccess(''), 3000);
  }

  function persist(next: OrdreFabrication[], message: string) {
    const normalized = next.map(normalizeOrder);
    setOrders(normalized);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new Event(DATA_EVENT));
    flash(message);
  }

  const filtered = useMemo(() => {
    const byStatus = filtre === 'Tous' ? orders : orders.filter((o) => o.statut === filtre);
    const needle = query.trim().toLowerCase();
    if (!needle) return byStatus;
    return byStatus.filter((o) => [o.idOF, o.produit, o.statut, o.dateDebut, o.dateFin].join(' ').toLowerCase().includes(needle));
  }, [filtre, orders, query]);

  function refresh() {
    const storedOrders = localStorage.getItem(STORAGE_KEY);
    const storedBoms = localStorage.getItem(BOM_STORAGE_KEY);
    setOrders(storedOrders ? (JSON.parse(storedOrders) as OrdreFabrication[]).map(normalizeOrder) : ORDRES_FABRICATION.map(normalizeOrder));
    setBomProducts(storedBoms ? uniqueProducts(JSON.parse(storedBoms) as Nomenclature[]) : uniqueProducts(NOMENCLATURES));
    flash('Ordres actualises.');
  }

  function openCreate() {
    setDraft({
      ...emptyOrder,
      idOF: nextSkuFromList('OF', orders.map((order) => order.idOF)),
      produit: bomProducts[0] || '',
      dateCreation: today,
      dateDebut: today,
      dateFin: today,
    });
    setModal({ type: 'create' });
  }

  function openEdit(order: OrdreFabrication) {
    setDraft(order);
    setModal({ type: 'edit', order });
  }

  function openActions(event: MouseEvent<HTMLButtonElement>, order: OrdreFabrication) {
    const rect = event.currentTarget.getBoundingClientRect();
    setActionMenu({ order, x: rect.right - 176, y: rect.bottom + 8 });
  }

  function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextDraft = normalizeOrder(draft);
    if (modal?.type === 'edit') {
      persist(orders.map((order) => order.idOF === modal.order.idOF ? nextDraft : order), 'OF modifie avec succes.');
    } else {
      persist([nextDraft, ...orders], 'OF cree avec succes.');
    }
    setModal(null);
  }

  function startOrder(order: OrdreFabrication) {
    persist(orders.map((item) => item.idOF === order.idOF ? { ...item, statut: 'En cours', avancement: Math.max(item.avancement || 50, 50) } : item), 'OF passe en cours.');
    setActionMenu(null);
  }

  function closeOrder(order: OrdreFabrication) {
    if (window.confirm(`Cloturer, valider et supprimer ${order.idOF} ?`)) {
      persist(orders.filter((item) => item.idOF !== order.idOF), 'OF cloture, valide et supprime.');
      setActionMenu(null);
    }
  }

  function deleteOrder(order: OrdreFabrication) {
    if (window.confirm(`Supprimer ${order.idOF} ?`)) {
      persist(orders.filter((item) => item.idOF !== order.idOF), 'OF supprime.');
      setActionMenu(null);
    }
  }

  return (
    <AppLayout>
      <Header title="Ordres de Fabrication" subtitle="Gestion et suivi des OFs" searchValue={query} onSearch={setQuery} onRefresh={refresh}/>
      <div className="p-6 space-y-6">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <KpiCard title="OFs en cours" value={orders.filter((o) => o.statut === 'En cours').length} icon={<Clock size={16}/>} color="#2563eb"/>
          <KpiCard title="OFs en attente" value={orders.filter((o) => o.statut === 'En attente').length} icon={<ClipboardList size={16}/>} color="#7c3aed"/>
          <KpiCard title="Quantite totale" value={orders.reduce((sum, order) => sum + order.quantite, 0)} icon={<CheckCircle size={16}/>} color="#10b981"/>
          <KpiCard title="Produits BOM" value={bomProducts.length} icon={<AlertCircle size={16}/>} color="#f59e0b"/>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
            {STATUTS.map((s) => (
              <button key={s} onClick={() => setFiltre(s)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all ${filtre === s ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                {s}
              </button>
            ))}
          </div>
          <Btn variant="primary" onClick={openCreate}><Plus size={14}/> Creer OF</Btn>
        </div>

        <DataTable
          columns={[
            { key: 'idOF', label: 'N OF', render: (r) => <span className="font-mono font-bold text-blue-700">{r.idOF}</span> },
            { key: 'produit', label: 'Produit', render: (r) => <span className="font-medium">{r.produit}</span> },
            { key: 'quantite', label: 'Qte', render: (r) => <span className="font-semibold">{r.quantite} pcs</span> },
            { key: 'dateDebut', label: 'Debut', render: (r) => <span className="text-gray-500">{r.dateDebut}</span> },
            { key: 'dateFin', label: 'Fin prevue', render: (r) => <span className="text-gray-500">{r.dateFin}</span> },
            { key: 'avancement', label: 'Avancement', render: (r) => <div className="w-32"><ProgressBar value={r.avancement} color="#3b82f6"/></div> },
            { key: 'statut', label: 'Statut', render: (r) => <StatusBadge status={r.statut}/> },
            { key: 'actions', label: 'Actions', render: (r) => (
              <div className="flex justify-center">
                <button
                  aria-label={`Actions ${r.idOF}`}
                  onClick={(event) => openActions(event, r)}
                  className="rounded-lg border border-blue-100 bg-white p-2 text-gray-500 shadow-sm hover:bg-blue-50 hover:text-blue-700"
                >
                  <MoreVertical size={15}/>
                </button>
              </div>
            )},
          ]}
          data={filtered}
        />
      </div>

      {actionMenu && (
        <>
          <button aria-label="Fermer actions" onClick={() => setActionMenu(null)} className="fixed inset-0 z-40 cursor-default bg-transparent"/>
          <div
            className="fixed z-50 w-44 rounded-lg border border-blue-100 bg-white p-1 text-sm shadow-2xl"
            style={{ left: Math.max(12, actionMenu.x), top: actionMenu.y }}
          >
            <button onClick={() => { setModal({ type: 'view', order: actionMenu.order }); setActionMenu(null); }} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-gray-700 hover:bg-blue-50">
              <Eye size={14}/> Voir
            </button>
            <button onClick={() => { openEdit(actionMenu.order); setActionMenu(null); }} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-gray-700 hover:bg-blue-50">
              <Pencil size={14}/> Modifier
            </button>
            {actionMenu.order.statut === 'En attente' && (
              <button onClick={() => startOrder(actionMenu.order)} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-blue-700 hover:bg-blue-50">
                <Check size={14}/> Mettre en cours
              </button>
            )}
            <button onClick={() => closeOrder(actionMenu.order)} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-green-700 hover:bg-green-50">
              <CheckCircle size={14}/> Cloturer
            </button>
            <button onClick={() => deleteOrder(actionMenu.order)} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-red-700 hover:bg-red-50">
              <Trash2 size={14}/> Supprimer
            </button>
          </div>
        </>
      )}

      {(modal?.type === 'create' || modal?.type === 'edit') && (
        <Modal title={modal.type === 'create' ? 'Creer ordre de fabrication' : 'Modifier ordre de fabrication'} onClose={() => setModal(null)}>
          <form onSubmit={submitOrder} className="grid gap-4">
            <div className="grid gap-1 text-xs font-semibold text-gray-500">
              Code OF automatique
              <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm font-bold text-blue-700">{draft.idOF}</div>
            </div>
            <label className="grid gap-1 text-xs font-semibold text-gray-500">
              Produit BOM
              <select required value={draft.produit} onChange={(e) => setDraft({ ...draft, produit: e.target.value })} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-800 outline-none focus:border-blue-400">
                {bomProducts.map((product) => <option key={product} value={product}>{product}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-xs font-semibold text-gray-500">
                Debut
                <input type="date" value={draft.dateDebut} onChange={(e) => setDraft({ ...draft, dateDebut: e.target.value })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-400"/>
              </label>
              <label className="grid gap-1 text-xs font-semibold text-gray-500">
                Fin
                <input type="date" value={draft.dateFin} onChange={(e) => setDraft({ ...draft, dateFin: e.target.value })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-400"/>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-xs font-semibold text-gray-500">
                Quantite
                <input required type="number" min={1} value={draft.quantite} onChange={(e) => setDraft({ ...draft, quantite: Number(e.target.value) })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-400"/>
              </label>
              <div className="grid gap-1 text-xs font-semibold text-gray-500">
                Statut
                <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm font-bold text-blue-700">{draft.statut}</div>
              </div>
            </div>
            <button className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700">Enregistrer</button>
          </form>
        </Modal>
      )}

      {modal?.type === 'view' && (
        <Modal title={`Detail ${modal.order.idOF}`} onClose={() => setModal(null)}>
          <div className="grid gap-3 text-sm">
            <p><b>Produit:</b> {modal.order.produit}</p>
            <p><b>Quantite:</b> {modal.order.quantite} pcs</p>
            <p><b>Periode:</b> {modal.order.dateDebut} - {modal.order.dateFin}</p>
            <p><b>Statut:</b> {modal.order.statut}</p>
            <p><b>Avancement:</b> {modal.order.avancement}%</p>
          </div>
        </Modal>
      )}
    </AppLayout>
  );
}
