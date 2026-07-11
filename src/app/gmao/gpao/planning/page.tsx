'use client';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { KpiCard, Btn, SectionHeader, ProgressBar, StatusBadge } from '@/gpao/components/ui';
import { Calendar, Play, RefreshCw, AlertTriangle, CheckCircle, TrendingUp, X, Snowflake } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { FormEvent, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'gpao_planning_state';
const APP_NOTIFICATIONS_STORAGE_KEY = 'gpao_app_notifications';
const APP_NOTIFICATIONS_EVENT = 'gpao_app_notifications_changed';
const DATA_EVENT = 'gpao_planning_data_changed';

const BASE_PDP_DATA = [
  { semaine: 'S17', prevision: 180, commandes: 160, capacite: 200 },
  { semaine: 'S18', prevision: 210, commandes: 195, capacite: 200 },
  { semaine: 'S19', prevision: 195, commandes: 180, capacite: 200 },
  { semaine: 'S20', prevision: 230, commandes: 210, capacite: 200 },
  { semaine: 'S21', prevision: 215, commandes: 0, capacite: 200 },
  { semaine: 'S22', prevision: 200, commandes: 0, capacite: 200 },
  { semaine: 'S23', prevision: 190, commandes: 0, capacite: 200 },
  { semaine: 'S24', prevision: 205, commandes: 0, capacite: 200 },
  { semaine: 'S25', prevision: 220, commandes: 0, capacite: 200 },
  { semaine: 'S26', prevision: 198, commandes: 0, capacite: 200 },
  { semaine: 'S27', prevision: 212, commandes: 0, capacite: 200 },
  { semaine: 'S28', prevision: 188, commandes: 0, capacite: 200 },
];

type ProposalStatus = 'A valider' | 'Valide' | 'Rejete';
type Proposal = {
  ref: string;
  article: string;
  type: 'Achat' | 'Fabrication' | 'Sous-traitance';
  quantite: number;
  dateBesoins: string;
  delai: string;
  fournisseur: string;
  statut: ProposalStatus;
};

const INITIAL_PROPOSALS: Proposal[] = [
  { ref: 'MP-001', article: 'Acier S355', type: 'Achat', quantite: 500, dateBesoins: '2024-04-22', delai: '5j', fournisseur: 'MetalPro', statut: 'A valider' },
  { ref: 'MP-002', article: 'Roulement SKF 6205', type: 'Achat', quantite: 120, dateBesoins: '2024-04-20', delai: '7j', fournisseur: 'SKF Tunisia', statut: 'A valider' },
  { ref: 'OF-P001', article: 'Moteur A200', type: 'Fabrication', quantite: 30, dateBesoins: '2024-04-25', delai: '5j', fournisseur: '-', statut: 'A valider' },
  { ref: 'ST-001', article: 'Traitement thermique', type: 'Sous-traitance', quantite: 50, dateBesoins: '2024-04-28', delai: '10j', fournisseur: 'TraitPro', statut: 'Valide' },
];

const CHARGE_DATA = [
  { centre: 'Usinage', charge: 88, capacite: 100 },
  { centre: 'Assemblage', charge: 72, capacite: 100 },
  { centre: 'Soudure', charge: 95, capacite: 100 },
  { centre: 'Test', charge: 45, capacite: 100 },
];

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

export default function PlanningPage() {
  const [horizon, setHorizon] = useState('8');
  const [proposals, setProposals] = useState<Proposal[]>(INITIAL_PROPOSALS);
  const [mrpLaunched, setMrpLaunched] = useState(false);
  const [lastMrp, setLastMrp] = useState('15/04/2024 a 08:30');
  const [frozen, setFrozen] = useState(false);
  const [query, setQuery] = useState('');
  const [success, setSuccess] = useState('');
  const [simulationOpen, setSimulationOpen] = useState(false);
  const [scenario, setScenario] = useState({ demande: 10, capacite: 0 });

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      setHorizon(parsed.horizon || '8');
      setProposals(parsed.proposals || INITIAL_PROPOSALS);
      setMrpLaunched(Boolean(parsed.mrpLaunched));
      setLastMrp(parsed.lastMrp || '15/04/2024 a 08:30');
      setFrozen(Boolean(parsed.frozen));
    }
  }, []);

  function persist(next = { horizon, proposals, mrpLaunched, lastMrp, frozen }) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function flash(message: string) {
    setSuccess(message);
    setTimeout(() => setSuccess(''), 3000);
  }

  const chartData = useMemo(() => {
    const base = BASE_PDP_DATA.slice(0, Number(horizon)).map((item) => ({
      ...item,
      prevision: Math.max(0, Math.round(item.prevision * (1 + scenario.demande / 100))),
      capacite: Math.max(1, Math.round(item.capacite * (1 + scenario.capacite / 100))),
    }));
    return base;
  }, [horizon, scenario.capacite, scenario.demande]);

  const filteredProposals = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return proposals;
    return proposals.filter((p) => [p.ref, p.article, p.type, p.fournisseur, p.statut].join(' ').toLowerCase().includes(needle));
  }, [proposals, query]);

  const mape = useMemo(() => {
    const points = chartData.filter((item) => item.commandes > 0);
    const value = points.reduce((sum, item) => sum + Math.abs(item.prevision - item.commandes) / item.commandes, 0) / Math.max(1, points.length);
    return (value * 100).toFixed(1);
  }, [chartData]);

  function changeHorizon(value: string) {
    setHorizon(value);
    persist({ horizon: value, proposals, mrpLaunched, lastMrp, frozen });
  }

  function launchMrp() {
    const now = new Date().toLocaleString('fr-FR');
    const next = proposals.map((p) => p.statut === 'Rejete' ? { ...p, statut: 'A valider' as ProposalStatus } : p);
    setProposals(next);
    setMrpLaunched(true);
    setLastMrp(now);
    persist({ horizon, proposals: next, mrpLaunched: true, lastMrp: now, frozen });
    const notifications = JSON.parse(localStorage.getItem(APP_NOTIFICATIONS_STORAGE_KEY) || '[]');
    localStorage.setItem(APP_NOTIFICATIONS_STORAGE_KEY, JSON.stringify([
      {
        id: `mrp-${Date.now()}`,
        title: 'Calcul MRP lance',
        body: `MRP execute le ${now}. ${next.filter((p) => p.statut === 'A valider').length} proposition(s) a valider.`,
        href: '/planning',
      },
      ...notifications,
    ].slice(0, 20)));
    window.dispatchEvent(new Event(APP_NOTIFICATIONS_EVENT));
    window.dispatchEvent(new Event(DATA_EVENT));
    flash('Calcul MRP lance avec succes.');
  }

  function setProposalStatus(ref: string, statut: ProposalStatus) {
    const next = proposals.map((p) => p.ref === ref ? { ...p, statut } : p);
    setProposals(next);
    persist({ horizon, proposals: next, mrpLaunched, lastMrp, frozen });
    flash(statut === 'Valide' ? 'Proposition validee.' : 'Proposition rejetee.');
  }

  function bulkStatus(statut: ProposalStatus) {
    const next = proposals.map((p) => p.statut === 'A valider' ? { ...p, statut } : p);
    setProposals(next);
    persist({ horizon, proposals: next, mrpLaunched, lastMrp, frozen });
    flash(statut === 'Valide' ? 'Toutes les propositions ont ete validees.' : 'Toutes les propositions ont ete rejetees.');
  }

  function toggleFreeze() {
    const nextFrozen = !frozen;
    setFrozen(nextFrozen);
    persist({ horizon, proposals, mrpLaunched, lastMrp, frozen: nextFrozen });
    flash(nextFrozen ? 'Periode gelee.' : 'Periode deverrouillee.');
  }

  function refresh() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      setHorizon(parsed.horizon || '8');
      setProposals(parsed.proposals || INITIAL_PROPOSALS);
      setMrpLaunched(Boolean(parsed.mrpLaunched));
      setLastMrp(parsed.lastMrp || lastMrp);
      setFrozen(Boolean(parsed.frozen));
    }
    flash('Planning actualise.');
  }

  function submitScenario(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSimulationOpen(false);
    flash('Simulation what-if appliquee.');
  }

  return (
    <AppLayout>
      <Header
        title="Planning - PDP / MRP"
        subtitle="Planificateur - Plan Directeur & Calcul des Besoins"
        searchValue={query}
        onSearch={setQuery}
        onRefresh={refresh}
      />
      <div className="p-6 space-y-6">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <KpiCard title="MAPE Previsions" value={mape} unit="%" icon={<TrendingUp size={16}/>} color="#10b981" subtitle="Objectif < 10%"/>
          <KpiCard title="Horizon PDP" value={horizon} unit=" sem." icon={<Calendar size={16}/>} color="#2563eb"/>
          <KpiCard title="Propositions MRP" value={proposals.filter((m) => m.statut === 'A valider').length} icon={<AlertTriangle size={16}/>} color="#f59e0b" subtitle="A valider"/>
          <KpiCard title="Centres en surcharge" value={CHARGE_DATA.filter((c) => c.charge > 90).length} icon={<AlertTriangle size={16}/>} color="#ef4444" subtitle="Charge > 90%"/>
        </div>

        <div className="card p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <SectionHeader title="Plan Directeur de Production (PDP)"/>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-gray-500">Horizon :</span>
              {['4','8','12'].map((h) => (
                <button key={h} onClick={() => changeHorizon(h)}
                  className={`rounded px-3 py-1 text-xs font-medium transition-all ${horizon===h?'bg-blue-600 text-white':'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                  {h} sem.
                </button>
              ))}
              <Btn variant="secondary" small onClick={() => setSimulationOpen(true)}>Simulation what-if</Btn>
              <Btn variant="primary" small onClick={toggleFreeze}><Snowflake size={12}/> {frozen ? 'Degeler la periode' : 'Geler la periode'}</Btn>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartData} barSize={20}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f4f9"/>
              <XAxis dataKey="semaine" tick={{fontSize:11}}/>
              <YAxis tick={{fontSize:11}}/>
              <Tooltip/>
              <Legend wrapperStyle={{fontSize:11}}/>
              <Bar dataKey="prevision" name="Prevision IA" fill="#3b82f6" radius={[3,3,0,0]}/>
              <Bar dataKey="commandes" name="Commandes" fill="#10b981" radius={[3,3,0,0]}/>
              <Bar dataKey="capacite" name="Capacite max" fill="#e5e7eb" radius={[3,3,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="card p-4">
            <SectionHeader title="Charge vs Capacite par Centre"/>
            <div className="space-y-4">
              {CHARGE_DATA.map((c) => (
                <div key={c.centre}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-gray-700">{c.centre}</span>
                    <span className={`font-bold ${c.charge > 90 ? 'text-red-600' : c.charge > 80 ? 'text-amber-600' : 'text-green-600'}`}>{c.charge}%</span>
                  </div>
                  <ProgressBar value={c.charge} color={c.charge > 90 ? '#ef4444' : c.charge > 80 ? '#f59e0b' : '#10b981'}/>
                  {c.charge > 90 && <p className="mt-0.5 flex items-center gap-1 text-xs text-red-500"><AlertTriangle size={10}/> Surcharge detectee</p>}
                </div>
              ))}
            </div>
          </div>

          <div className="card p-4">
            <SectionHeader title="Calcul MRP"/>
            <div className="space-y-3">
              <div className="rounded-xl bg-blue-50 p-4 text-center">
                <p className="mb-2 text-xs text-gray-500">Dernier calcul MRP</p>
                <p className="text-sm font-bold text-blue-700">{lastMrp}</p>
                <p className="mt-1 text-xs text-gray-400">10 245 articles traites en 3 min 12 sec</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={launchMrp} className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-medium text-white transition-all hover:bg-blue-700">
                  <Play size={14}/> Lancer MRP
                </button>
                <button onClick={() => setSimulationOpen(true)} className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50">
                  <RefreshCw size={14}/> Simulation
                </button>
              </div>
              {mrpLaunched && <div className="flex animate-fade items-center gap-2 rounded-lg bg-green-50 p-3"><CheckCircle size={16} className="text-green-600"/><p className="text-xs font-medium text-green-700">Calcul MRP lance avec succes.</p></div>}
              {frozen && <div className="flex items-center gap-2 rounded-lg bg-blue-50 p-3"><Snowflake size={16} className="text-blue-600"/><p className="text-xs font-medium text-blue-700">Periode gelee: les decisions sont conservees.</p></div>}
            </div>
          </div>
        </div>

        <div className="card p-4">
          <SectionHeader title="Propositions d'Ordres (MRP)"
            action={<div className="flex gap-2"><Btn variant="secondary" small onClick={() => bulkStatus('Rejete')}>Tout rejeter</Btn><Btn variant="primary" small onClick={() => bulkStatus('Valide')}><CheckCircle size={12}/> Tout valider</Btn></div>}/>
          <div className="overflow-x-auto rounded-xl border border-blue-100">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reference</th><th>Article</th><th>Type</th><th>Quantite</th>
                  <th>Date besoin</th><th>Delai</th><th>Fournisseur</th><th>Statut</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProposals.map((p) => (
                  <tr key={p.ref}>
                    <td><span className="font-mono text-xs text-blue-700">{p.ref}</span></td>
                    <td><span className="font-medium">{p.article}</span></td>
                    <td>
                      <span className={`rounded px-2 py-0.5 text-xs font-semibold ${p.type==='Achat' ? 'bg-blue-100 text-blue-700' : p.type==='Fabrication' ? 'bg-green-100 text-green-700' : 'bg-purple-100 text-purple-700'}`}>{p.type}</span>
                    </td>
                    <td><span className="font-bold">{p.quantite}</span></td>
                    <td><span className="text-gray-500">{p.dateBesoins}</span></td>
                    <td><span className="text-gray-500">{p.delai}</span></td>
                    <td><span className="text-gray-600">{p.fournisseur}</span></td>
                    <td><StatusBadge status={p.statut}/></td>
                    <td>
                      <div className="flex gap-1">
                        {p.statut === 'A valider' && <>
                          <Btn variant="primary" small onClick={() => setProposalStatus(p.ref, 'Valide')}>Valider</Btn>
                          <Btn variant="danger" small onClick={() => setProposalStatus(p.ref, 'Rejete')}>Rejeter</Btn>
                        </>}
                        {p.statut === 'Valide' && <span className="text-xs font-semibold text-green-600">Valide</span>}
                        {p.statut === 'Rejete' && <span className="text-xs font-semibold text-red-600">Rejete</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {simulationOpen && (
        <Modal title="Simulation what-if" onClose={() => setSimulationOpen(false)}>
          <form onSubmit={submitScenario} className="grid gap-3">
            <label className="text-xs text-gray-500">Variation demande (%)</label>
            <input type="number" value={scenario.demande} onChange={(e) => setScenario({ ...scenario, demande: Number(e.target.value) })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none"/>
            <label className="text-xs text-gray-500">Variation capacite (%)</label>
            <input type="number" value={scenario.capacite} onChange={(e) => setScenario({ ...scenario, capacite: Number(e.target.value) })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none"/>
            <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white">Appliquer la simulation</button>
          </form>
        </Modal>
      )}
    </AppLayout>
  );
}
