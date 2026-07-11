'use client';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { Btn, KpiCard, SectionHeader, StatusBadge } from '@/gpao/components/ui';
import { AlertTriangle, CalendarDays, CheckCircle, Clock, Eye, RefreshCw, Settings, Shuffle, X } from 'lucide-react';
import { MACHINES, ORDRES_FABRICATION } from '@/gpao/lib/data';
import { gmaoApi } from '@/gpao/lib/api';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { Machine, OrdreFabrication } from '@/gpao/types';

const ORDERS_STORAGE_KEY = 'gpao_ordres_fabrication';
const PLANNING_STORAGE_KEY = 'gpao_planning_state';
const ASSIGNMENTS_STORAGE_KEY = 'gpao_gantt_assignments';
const DATA_EVENT = 'gpao_planning_data_changed';

const DAY_LABELS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const COLORS = ['#2563eb', '#10b981', '#7c3aed', '#f59e0b', '#ef4444', '#0891b2', '#16a34a', '#9333ea'];
const ALGOS = ['EDD - fin souhaitee', 'SPT - quantite courte', 'FIFO - creation', 'Charge machine'];

type Assignment = {
  machine: string;
  start: number;
  duration: number;
  color: string;
};

type ModalState =
  | { type: 'constraints' }
  | { type: 'scenario' }
  | { type: 'detail'; order: OrdreFabrication; assignment?: Assignment }
  | null;

function todayInput() {
  return new Date().toISOString().slice(0, 10);
}

function dateInput(date: Date) {
  return date.toISOString().slice(0, 10);
}

function mondayOf(value: Date) {
  const date = new Date(value);
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  date.setHours(0, 0, 0, 0);
  return date;
}

function normalizeOrder(order: OrdreFabrication): OrdreFabrication {
  const statut = order.statut === 'En cours' ? 'En cours' : 'En attente';
  return {
    ...order,
    statut,
    avancement: statut === 'En cours' ? Math.max(order.avancement || 50, 50) : 0,
  };
}

function durationFor(order: OrdreFabrication) {
  return Math.min(3, Math.max(1, Math.ceil(order.quantite / 50)));
}

function loadOrdersFromStorage() {
  const stored = localStorage.getItem(ORDERS_STORAGE_KEY);
  const base = stored ? (JSON.parse(stored) as OrdreFabrication[]) : ORDRES_FABRICATION;
  const normalized = base.map(normalizeOrder);
  const refs = new Set(normalized.map((order) => order.idOF));

  const planningStored = localStorage.getItem(PLANNING_STORAGE_KEY);
  if (planningStored) {
    try {
      const planning = JSON.parse(planningStored) as {
        proposals?: Array<{ ref: string; article: string; type: string; quantite: number; dateBesoins: string; statut: string }>;
      };
      const mrpOrders = (planning.proposals || [])
        .filter((proposal) => proposal.type === 'Fabrication' && !refs.has(proposal.ref))
        .map((proposal) => normalizeOrder({
          idOF: proposal.ref,
          produit: proposal.article,
          dateCreation: todayInput(),
          dateDebut: proposal.dateBesoins,
          dateFin: proposal.dateBesoins,
          quantite: proposal.quantite,
          statut: proposal.statut === 'Valide' ? 'En cours' : 'En attente',
          avancement: proposal.statut === 'Valide' ? 50 : 0,
          coutStandard: 0,
          coutReel: 0,
        }));
      return [...normalized, ...mrpOrders];
    } catch {
      return normalized;
    }
  }

  return normalized;
}

function loadAssignments() {
  try {
    return JSON.parse(localStorage.getItem(ASSIGNMENTS_STORAGE_KEY) || '{}') as Record<string, Assignment>;
  } catch {
    return {};
  }
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 px-4">
      <div className="w-full max-w-lg rounded-lg bg-white shadow-2xl">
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

export default function OrdonnancementPage() {
  const [orders, setOrders] = useState<OrdreFabrication[]>(ORDRES_FABRICATION.map(normalizeOrder));
  const [assignments, setAssignments] = useState<Record<string, Assignment>>({});
  const [machines, setMachines] = useState<Machine[]>(MACHINES);
  const [backendStatus, setBackendStatus] = useState<'connecte' | 'local'>('local');
  const [algo, setAlgo] = useState(ALGOS[0]);
  const [weekStart, setWeekStart] = useState(dateInput(mondayOf(new Date())));
  const [query, setQuery] = useState('');
  const [success, setSuccess] = useState('');
  const [modal, setModal] = useState<ModalState>(null);

  const machineNames = useMemo(() => {
    const names = machines.map((machine) => machine.nom || machine.idMachine).filter(Boolean);
    return names.length ? names.slice(0, 6) : MACHINES.map((machine) => machine.nom);
  }, [machines]);

  const weekDays = useMemo(() => {
    const monday = mondayOf(new Date(weekStart));
    return DAY_LABELS.map((label, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      return { label, date: dateInput(date), day: date.getDate() };
    });
  }, [weekStart]);

  useEffect(() => {
    refreshAll();
    const refresh = () => refreshAll();
    window.addEventListener(DATA_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(DATA_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  async function refreshAll() {
    const nextOrders = loadOrdersFromStorage();
    setOrders(nextOrders);
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(nextOrders));
    setAssignments(loadAssignments());

    try {
      const response = await gmaoApi.machines();
      setMachines(response.data.length ? response.data : MACHINES);
      setBackendStatus('connecte');
    } catch {
      setMachines(MACHINES);
      setBackendStatus('local');
    }
  }

  function flash(message: string) {
    setSuccess(message);
    setTimeout(() => setSuccess(''), 3000);
  }

  function persistOrders(nextOrders: OrdreFabrication[], message: string) {
    const normalized = nextOrders.map(normalizeOrder);
    setOrders(normalized);
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new Event(DATA_EVENT));
    flash(message);
  }

  function persistAssignments(nextAssignments: Record<string, Assignment>) {
    setAssignments(nextAssignments);
    localStorage.setItem(ASSIGNMENTS_STORAGE_KEY, JSON.stringify(nextAssignments));
  }

  const scheduledOrders = useMemo(() => {
    return orders
      .filter((order) => order.statut === 'En cours' && assignments[order.idOF])
      .map((order) => ({ order, assignment: assignments[order.idOF] }));
  }, [assignments, orders]);

  const queue = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const pending = orders.filter((order) => order.statut === 'En attente' || !assignments[order.idOF]);
    if (!needle) return pending;
    return pending.filter((order) => [order.idOF, order.produit, order.dateDebut, order.dateFin].join(' ').toLowerCase().includes(needle));
  }, [assignments, orders, query]);

  const conflicts = useMemo(() => {
    const list: string[] = [];
    machineNames.forEach((machine) => {
      const onMachine = scheduledOrders.filter((item) => item.assignment.machine === machine);
      for (let i = 0; i < onMachine.length; i++) {
        for (let j = i + 1; j < onMachine.length; j++) {
          const a = onMachine[i];
          const b = onMachine[j];
          if (a.assignment.start < b.assignment.start + b.assignment.duration && b.assignment.start < a.assignment.start + a.assignment.duration) {
            list.push(`${machine}: ${a.order.idOF}/${b.order.idOF}`);
          }
        }
      }
    });
    return list;
  }, [machineNames, scheduledOrders]);

  function sortOrders(orderList: OrdreFabrication[]) {
    const copy = [...orderList];
    if (algo.startsWith('SPT')) return copy.sort((a, b) => a.quantite - b.quantite);
    if (algo.startsWith('FIFO')) return copy.sort((a, b) => a.dateCreation.localeCompare(b.dateCreation));
    if (algo.startsWith('Charge')) return copy.sort((a, b) => b.quantite - a.quantite);
    return copy.sort((a, b) => a.dateFin.localeCompare(b.dateFin));
  }

  function buildPlan(orderList: OrdreFabrication[]) {
    const sorted = sortOrders(orderList);
    const nextAssignments: Record<string, Assignment> = {};
    const machineLoads = Object.fromEntries(machineNames.map((machine) => [machine, 0])) as Record<string, number>;

    sorted.forEach((order, index) => {
      const machine = machineNames[index % Math.max(1, machineNames.length)];
      const start = Math.min(6, machineLoads[machine] || 0);
      const duration = durationFor(order);
      nextAssignments[order.idOF] = {
        machine,
        start,
        duration: Math.min(duration, 7 - start),
        color: COLORS[index % COLORS.length],
      };
      machineLoads[machine] = Math.min(6, start + duration);
    });

    return nextAssignments;
  }

  function replanifier() {
    const nextAssignments = buildPlan(orders);
    const nextOrders = orders.map((order) => {
      const assignment = nextAssignments[order.idOF];
      const monday = mondayOf(new Date(weekStart));
      const debut = new Date(monday);
      debut.setDate(monday.getDate() + assignment.start);
      const fin = new Date(debut);
      fin.setDate(debut.getDate() + assignment.duration - 1);
      return {
        ...order,
        statut: 'En cours' as const,
        avancement: Math.max(order.avancement || 50, 50),
        dateDebut: dateInput(debut),
        dateFin: dateInput(fin),
      };
    });
    persistAssignments(nextAssignments);
    persistOrders(nextOrders, 'Gantt re-planifie et connecte aux OF/PDP.');
  }

  function placeOrder(order: OrdreFabrication) {
    const machine = machineNames[Object.keys(assignments).length % Math.max(1, machineNames.length)];
    const sameMachineCount = Object.values(assignments).filter((assignment) => assignment.machine === machine).length;
    const nextAssignments = {
      ...assignments,
      [order.idOF]: {
        machine,
        start: Math.min(6, sameMachineCount),
        duration: durationFor(order),
        color: COLORS[Object.keys(assignments).length % COLORS.length],
      },
    };
    persistAssignments(nextAssignments);
    persistOrders(orders.map((item) => item.idOF === order.idOF ? { ...item, statut: 'En cours', avancement: 50 } : item), `${order.idOF} place dans le Gantt.`);
  }

  function removeFromGantt(order: OrdreFabrication) {
    const nextAssignments = { ...assignments };
    delete nextAssignments[order.idOF];
    persistAssignments(nextAssignments);
    persistOrders(orders.map((item) => item.idOF === order.idOF ? { ...item, statut: 'En attente', avancement: 0 } : item), `${order.idOF} retire du Gantt.`);
  }

  function resolveConflicts() {
    if (conflicts.length === 0) {
      flash('Aucun conflit a resoudre.');
      return;
    }
    replanifier();
  }

  function simulateScenario(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const monday = mondayOf(new Date(weekStart));
    monday.setDate(monday.getDate() + 7);
    setWeekStart(dateInput(monday));
    setModal(null);
    flash('Scenario applique sur la semaine suivante.');
  }

  function syncPdpBack() {
    refreshAll().then(() => flash(backendStatus === 'connecte' ? 'Synchronisation PDP/backend terminee.' : 'PDP synchronise, backend indisponible: mode local.'));
  }

  return (
    <AppLayout>
      <Header title="Ordonnancement Intelligent" subtitle="Gantt lundi-dimanche connecte PDP / backend" searchValue={query} onSearch={setQuery} onRefresh={syncPdpBack}/>
      <div className="space-y-6 p-6">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <KpiCard title="OF planifies" value={scheduledOrders.length} icon={<CalendarDays size={16}/>} color="#2563eb"/>
          <KpiCard title="A placer" value={queue.length} icon={<Clock size={16}/>} color="#f59e0b"/>
          <KpiCard title="Conflits" value={conflicts.length} icon={<AlertTriangle size={16}/>} color="#ef4444"/>
          <KpiCard title="Machines" value={machineNames.length} icon={<Settings size={16}/>} color={backendStatus === 'connecte' ? '#10b981' : '#7c3aed'} subtitle={backendStatus === 'connecte' ? 'Backend connecte' : 'Mode local'}/>
        </div>

        <div className="card flex flex-wrap items-center gap-3 p-4">
          <label className="flex items-center gap-2 text-xs font-semibold text-gray-500">
            Algorithme
            <select value={algo} onChange={(event) => setAlgo(event.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-700 outline-none focus:border-blue-400">
              {ALGOS.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-gray-500">
            Semaine
            <input type="date" value={weekStart} onChange={(event) => setWeekStart(dateInput(mondayOf(new Date(event.target.value))))} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-700 outline-none focus:border-blue-400"/>
          </label>
          <div className={`rounded-lg px-3 py-2 text-xs font-bold ${backendStatus === 'connecte' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
            {backendStatus === 'connecte' ? 'Backend connecte' : 'Backend non connecte'}
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <Btn variant="secondary" small onClick={syncPdpBack}><RefreshCw size={12}/> Sync PDP/back</Btn>
            <Btn variant="secondary" small onClick={() => setModal({ type: 'constraints' })}><Settings size={12}/> Contraintes</Btn>
            <Btn variant="secondary" small onClick={() => setModal({ type: 'scenario' })}><Shuffle size={12}/> Simuler</Btn>
            <Btn variant="primary" small onClick={replanifier}><CheckCircle size={12}/> Re-planifier</Btn>
          </div>
        </div>

        <div className={`rounded-xl border p-3 ${conflicts.length ? 'border-amber-200 bg-amber-50' : 'border-green-200 bg-green-50'}`}>
          <div className="flex flex-wrap items-center gap-3">
            {conflicts.length ? <AlertTriangle size={16} className="text-amber-500"/> : <CheckCircle size={16} className="text-green-600"/>}
            <p className={`text-xs font-medium ${conflicts.length ? 'text-amber-700' : 'text-green-700'}`}>
              {conflicts.length ? `${conflicts.length} conflit(s): ${conflicts.join(', ')}` : 'Aucun conflit detecte.'}
            </p>
            <button onClick={resolveConflicts} className="ml-auto rounded-lg bg-white px-3 py-2 text-xs font-bold text-blue-700 shadow-sm hover:bg-blue-50">
              Resoudre automatiquement
            </button>
          </div>
        </div>

        <div className="card p-4">
          <SectionHeader title="Diagramme de Gantt - Lundi a Dimanche"/>
          <div className="overflow-x-auto">
            <div className="min-w-[920px]">
              <div className="grid grid-cols-[190px_1fr]">
                <div/>
                <div className="grid" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
                  {weekDays.map((day) => (
                    <div key={day.date} className="border-l border-blue-100 bg-blue-50/60 py-2 text-center">
                      <p className="text-xs font-bold text-navy-700">{day.label}</p>
                      <p className="text-[11px] text-gray-500">{day.date}</p>
                    </div>
                  ))}
                </div>
              </div>

              {machineNames.map((machine) => {
                const machineItems = scheduledOrders.filter((item) => item.assignment.machine === machine);
                return (
                  <div key={machine} className="grid grid-cols-[190px_1fr] items-stretch border-t border-blue-50">
                    <div className="flex items-center pr-4 text-xs font-bold text-gray-700">{machine}</div>
                    <div className="relative grid min-h-[64px] bg-white" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
                      {weekDays.map((day) => <div key={day.date} className="border-l border-blue-50 bg-gray-50/50"/>)}
                      {machineItems.map(({ order, assignment }, index) => (
                        <button
                          key={order.idOF}
                          onClick={() => setModal({ type: 'detail', order, assignment })}
                          className="absolute flex items-center rounded-md px-2 text-left text-xs font-bold text-white shadow-sm transition hover:opacity-90"
                          style={{
                            left: `${(assignment.start / 7) * 100}%`,
                            width: `${(Math.min(assignment.duration, 7 - assignment.start) / 7) * 100}%`,
                            top: `${8 + (index % 2) * 26}px`,
                            height: 22,
                            background: assignment.color,
                          }}
                        >
                          <span className="truncate">{order.idOF} - {order.produit}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-gray-500">
            <span className="flex items-center gap-1"><CalendarDays size={13}/> Affichage fixe: Lundi a Dimanche</span>
            <span className="ml-auto italic">Cliquer sur une barre pour voir ou retirer du Gantt.</span>
          </div>
        </div>

        <div className="card p-4">
          <SectionHeader title="File d'attente PDP / MRP - A placer"/>
          <div className="overflow-x-auto rounded-xl border border-blue-100">
            <table className="data-table">
              <thead>
                <tr><th>OF</th><th>Produit</th><th>Quantite</th><th>Debut</th><th>Fin</th><th>Statut</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {queue.map((order) => (
                  <tr key={order.idOF}>
                    <td><span className="font-mono font-bold text-blue-700">{order.idOF}</span></td>
                    <td><span className="font-medium">{order.produit}</span></td>
                    <td><span className="font-semibold">{order.quantite} pcs</span></td>
                    <td><span className="text-gray-500">{order.dateDebut}</span></td>
                    <td><span className="text-gray-500">{order.dateFin}</span></td>
                    <td><StatusBadge status={order.statut}/></td>
                    <td>
                      <div className="flex gap-1">
                        <Btn variant="primary" small onClick={() => placeOrder(order)}>Placer Gantt</Btn>
                        <Btn variant="secondary" small onClick={() => setModal({ type: 'detail', order, assignment: assignments[order.idOF] })}><Eye size={12}/> Detail</Btn>
                      </div>
                    </td>
                  </tr>
                ))}
                {queue.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-gray-400">Aucun OF en attente.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modal?.type === 'constraints' && (
        <Modal title="Contraintes" onClose={() => setModal(null)}>
          <div className="grid gap-3 text-sm">
            <p><b>Machines chargees:</b> {machineNames.length}</p>
            <p><b>Backend:</b> {backendStatus === 'connecte' ? 'connecte via /api/gpao/machines' : 'non disponible, utilisation locale'}</p>
            <p><b>PDP/MRP:</b> lu depuis la page Planning et les OF en localStorage.</p>
            <p><b>Regle Gantt:</b> semaine fixe du lundi au dimanche, duree calculee depuis la quantite.</p>
          </div>
        </Modal>
      )}

      {modal?.type === 'scenario' && (
        <Modal title="Simulation" onClose={() => setModal(null)}>
          <form onSubmit={simulateScenario} className="grid gap-3">
            <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm font-semibold text-blue-700">
              Cette simulation decale le Gantt sur la semaine suivante, puis vous pouvez re-planifier.
            </div>
            <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700">Appliquer</button>
          </form>
        </Modal>
      )}

      {modal?.type === 'detail' && (
        <Modal title={`Detail ${modal.order.idOF}`} onClose={() => setModal(null)}>
          <div className="grid gap-3 text-sm">
            <p><b>Produit:</b> {modal.order.produit}</p>
            <p><b>Quantite:</b> {modal.order.quantite} pcs</p>
            <p><b>Debut:</b> {modal.order.dateDebut}</p>
            <p><b>Fin:</b> {modal.order.dateFin}</p>
            <p><b>Statut:</b> {modal.order.statut}</p>
            {modal.assignment && <p><b>Machine:</b> {modal.assignment.machine}</p>}
            {modal.assignment && <Btn variant="danger" onClick={() => { removeFromGantt(modal.order); setModal(null); }}>Retirer du Gantt</Btn>}
          </div>
        </Modal>
      )}
    </AppLayout>
  );
}
