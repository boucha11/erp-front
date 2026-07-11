'use client';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { KpiCard, Btn, SectionHeader } from '@/gpao/components/ui';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, RadarChart, Radar, PolarGrid, PolarAngleAxis, LineChart, Line } from 'recharts';
import { Play, CheckCircle, AlertTriangle, Zap, Copy, Download, RefreshCw, X, Settings, Trash2, RotateCcw, Plus } from 'lucide-react';
import { CENTRES_CHARGE, MACHINES, ORDRES_FABRICATION } from '@/gpao/lib/data';
import { gmaoApi } from '@/gpao/lib/api';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { CentreCharge, Machine, OrdreFabrication } from '@/gpao/types';

const ORDERS_STORAGE_KEY = 'gpao_ordres_fabrication';
const CENTRES_STORAGE_KEY = 'gpao_centres_charge';
const MACHINES_STORAGE_KEY = 'gpao_machines';
const SCENARIOS_STORAGE_KEY = 'gpao_simulation_scenarios';
const APPLIED_SCENARIO_KEY = 'gpao_simulation_applied';
const SETTINGS_STORAGE_KEY = 'gpao_simulation_settings';
const DATA_EVENT = 'gpao_planning_data_changed';

type Scenario = {
  id: string;
  nom: string;
  algo: string;
  horizon: number;
  capacite: '1x8h' | '2x8h' | '3x8h';
  sousTraitance: number;
  cout: number;
  makespan: number;
  retards: number;
  charge: number;
  trs: number;
  score: number;
  color: string;
};

type SimulationSettings = {
  objectif: 'delai' | 'cout' | 'trs' | 'equilibre';
  budgetMax: number;
  retardMax: number;
  chargeCible: number;
};

type ModalState =
  | { type: 'detail'; scenario: Scenario }
  | { type: 'settings' }
  | null;

const COLORS = ['#2563eb', '#10b981', '#7c3aed', '#f59e0b', '#ef4444', '#0891b2'];

function loadOrders() {
  try {
    return (JSON.parse(localStorage.getItem(ORDERS_STORAGE_KEY) || '[]') as OrdreFabrication[]);
  } catch {
    return ORDRES_FABRICATION;
  }
}

function calculateScenario(input: Pick<Scenario, 'id' | 'nom' | 'algo' | 'horizon' | 'capacite' | 'sousTraitance' | 'color'>, orders: OrdreFabrication[], centres: CentreCharge[], machines: Machine[]): Scenario {
  const activeOrders = orders.length ? orders : ORDRES_FABRICATION;
  const totalQty = activeOrders.reduce((sum, order) => sum + (order.quantite || 0), 0);
  const machineCount = Math.max(1, machines.length || MACHINES.length);
  const centreCount = Math.max(1, centres.length || CENTRES_CHARGE.length);
  const capacityFactor = input.capacite === '3x8h' ? 1.45 : input.capacite === '2x8h' ? 1.15 : 0.85;
  const algoFactor = input.algo === 'SPT' ? 0.88 : input.algo === 'EDD' ? 0.94 : input.algo === 'FIFO' ? 1 : 0.9;
  const subcontractFactor = 1 - input.sousTraitance / 140;

  const makespan = Math.max(1.2, (totalQty / (machineCount * 42)) * algoFactor * subcontractFactor / capacityFactor);
  const retards = Math.max(0, Math.round((activeOrders.length / 2) * algoFactor - input.sousTraitance / 25 - (capacityFactor - 1) * 3));
  const charge = Math.max(35, Math.min(130, Math.round((totalQty / (centreCount * 55)) / capacityFactor * 100)));
  const trs = Math.max(50, Math.min(96, Math.round(78 + (capacityFactor - 1) * 15 + input.sousTraitance / 5 + (input.algo === 'SPT' ? 4 : 0))));
  const cout = Math.round(totalQty * 120 * capacityFactor + input.sousTraitance * 420 + machineCount * 950);
  const score = Math.round(100 - makespan * 7 - retards * 8 + trs * 0.35 - Math.max(0, charge - 95) * 0.8 - input.sousTraitance * 0.25);

  return {
    ...input,
    makespan: Number(makespan.toFixed(1)),
    retards,
    charge,
    trs,
    cout,
    score,
  };
}

function defaultScenarios(orders: OrdreFabrication[], centres: CentreCharge[], machines: Machine[]) {
  return [
    calculateScenario({ id: 'S1', nom: 'Baseline actuelle', algo: 'EDD', horizon: 8, capacite: '2x8h', sousTraitance: 0, color: '#94a3b8' }, orders, centres, machines),
    calculateScenario({ id: 'S2', nom: 'Optimisation SPT', algo: 'SPT', horizon: 8, capacite: '2x8h', sousTraitance: 0, color: '#2563eb' }, orders, centres, machines),
    calculateScenario({ id: 'S3', nom: 'Heures supp. capacite', algo: 'EDD', horizon: 8, capacite: '3x8h', sousTraitance: 0, color: '#10b981' }, orders, centres, machines),
    calculateScenario({ id: 'S4', nom: 'Sous-traitance partielle', algo: 'FIFO', horizon: 8, capacite: '2x8h', sousTraitance: 25, color: '#f59e0b' }, orders, centres, machines),
  ];
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 px-4">
      <div className="w-full max-w-lg rounded-lg bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-blue-100 px-5 py-4">
          <h3 className="text-sm font-bold text-navy-700">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><X size={16}/></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export default function SimulationPage() {
  const [orders, setOrders] = useState<OrdreFabrication[]>(ORDRES_FABRICATION);
  const [centres, setCentres] = useState<CentreCharge[]>(CENTRES_CHARGE);
  const [machines, setMachines] = useState<Machine[]>(MACHINES);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [selectedId, setSelectedId] = useState('S1');
  const [backendStatus, setBackendStatus] = useState<'connecte' | 'local'>('local');
  const [simRunning, setSimRunning] = useState(false);
  const [success, setSuccess] = useState('');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<ModalState>(null);
  const [settings, setSettings] = useState<SimulationSettings>({ objectif: 'equilibre', budgetMax: 50000, retardMax: 0, chargeCible: 85 });
  const [draft, setDraft] = useState({
    nom: 'Scenario what-if',
    algo: 'SPT',
    horizon: 8,
    capacite: '2x8h' as Scenario['capacite'],
    sousTraitance: 0,
  });

  useEffect(() => {
    refreshData();
  }, []);

  async function refreshData() {
    const nextOrders = loadOrders();
    let nextCentres = CENTRES_CHARGE;
    let nextMachines = MACHINES;

    try {
      const storedCentres = localStorage.getItem(CENTRES_STORAGE_KEY);
      const storedMachines = localStorage.getItem(MACHINES_STORAGE_KEY);
      if (storedCentres) nextCentres = JSON.parse(storedCentres) as CentreCharge[];
      if (storedMachines) nextMachines = JSON.parse(storedMachines) as Machine[];
    } catch {}

    try {
      const [backendCentres, backendMachines] = await Promise.all([gmaoApi.centresCharge(), gmaoApi.machines()]);
      nextCentres = backendCentres.data.length ? backendCentres.data : nextCentres;
      nextMachines = backendMachines.data.length ? backendMachines.data : nextMachines;
      setBackendStatus('connecte');
    } catch {
      setBackendStatus('local');
    }

    setOrders(nextOrders);
    setCentres(nextCentres);
    setMachines(nextMachines);
    try {
      const storedSettings = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (storedSettings) setSettings(JSON.parse(storedSettings) as SimulationSettings);
    } catch {}

    const storedScenarios = localStorage.getItem(SCENARIOS_STORAGE_KEY);
    if (storedScenarios) {
      const parsed = JSON.parse(storedScenarios) as Partial<Scenario>[];
      if (parsed.every((scenario) => typeof scenario.score === 'number' && typeof scenario.makespan === 'number')) {
        setScenarios(parsed as Scenario[]);
      } else {
        const initial = defaultScenarios(nextOrders, nextCentres, nextMachines);
        setScenarios(initial);
        localStorage.setItem(SCENARIOS_STORAGE_KEY, JSON.stringify(initial));
      }
    } else {
      const initial = defaultScenarios(nextOrders, nextCentres, nextMachines);
      setScenarios(initial);
      localStorage.setItem(SCENARIOS_STORAGE_KEY, JSON.stringify(initial));
    }
  }

  function flash(message: string) {
    setSuccess(message);
    setTimeout(() => setSuccess(''), 3000);
  }

  function persist(next: Scenario[], message: string) {
    setScenarios(next);
    localStorage.setItem(SCENARIOS_STORAGE_KEY, JSON.stringify(next));
    flash(message);
  }

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return scenarios;
    return scenarios.filter((scenario) => [scenario.id, scenario.nom, scenario.algo, scenario.capacite].join(' ').toLowerCase().includes(needle));
  }, [query, scenarios]);

  const best = useMemo(() => scenarios.reduce((bestScenario, scenario) => scenario.score > bestScenario.score ? scenario : bestScenario, scenarios[0] || defaultScenarios(orders, centres, machines)[0]), [centres, machines, orders, scenarios]);
  const selected = scenarios.find((scenario) => scenario.id === selectedId) || best;

  const compareData = filtered.map((scenario) => ({
    name: scenario.id,
    makespan: scenario.makespan,
    retards: scenario.retards,
    charge: scenario.charge,
    trs: scenario.trs,
    score: scenario.score,
  }));

  const radarData = [
    { kpi: 'Delai', selected: Math.max(0, 100 - selected.makespan * 12), best: Math.max(0, 100 - best.makespan * 12) },
    { kpi: 'Retards', selected: Math.max(0, 100 - selected.retards * 25), best: Math.max(0, 100 - best.retards * 25) },
    { kpi: 'TRS', selected: selected.trs, best: best.trs },
    { kpi: 'Cout', selected: Math.max(0, 100 - selected.cout / 900), best: Math.max(0, 100 - best.cout / 900) },
    { kpi: 'Charge', selected: Math.max(0, 100 - Math.abs(selected.charge - 85)), best: Math.max(0, 100 - Math.abs(best.charge - 85)) },
  ];

  function runSimulation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSimRunning(true);
    window.setTimeout(() => {
      const id = `S${scenarios.length + 1}`;
      const scenario = calculateScenario({
        id,
        nom: draft.nom,
        algo: draft.algo,
        horizon: draft.horizon,
        capacite: draft.capacite,
        sousTraitance: draft.sousTraitance,
        color: COLORS[scenarios.length % COLORS.length],
      }, orders, centres, machines);
      persist([scenario, ...scenarios], `${id} cree et calcule.`);
      setSelectedId(id);
      setSimRunning(false);
    }, 900);
  }

  function duplicateScenario() {
    const source = selected;
    const id = `S${scenarios.length + 1}`;
    const copy = { ...source, id, nom: `${source.nom} - copie`, color: COLORS[scenarios.length % COLORS.length] };
    persist([copy, ...scenarios], `${id} duplique.`);
    setSelectedId(id);
  }

  function optimize() {
    const targetCapacity = settings.objectif === 'delai' || settings.objectif === 'trs' ? '3x8h' : '2x8h';
    const subcontract = settings.objectif === 'cout' ? 0 : settings.objectif === 'delai' ? 20 : 10;
    const id = `S${scenarios.length + 1}`;
    const optimized = calculateScenario({
      id,
      nom: 'Optimisation automatique',
      algo: 'SPT',
      horizon: 8,
      capacite: targetCapacity,
      sousTraitance: subcontract,
      color: '#10b981',
    }, orders, centres, machines);
    persist([optimized, ...scenarios], 'Scenario optimise genere.');
    setSelectedId(id);
  }

  function applyScenario() {
    localStorage.setItem(APPLIED_SCENARIO_KEY, JSON.stringify(selected));
    window.dispatchEvent(new Event(DATA_EVENT));
    flash(`${selected.id} applique au planning.`);
  }

  function newScenario() {
    setDraft({
      nom: `Scenario S${scenarios.length + 1}`,
      algo: 'SPT',
      horizon: 8,
      capacite: '2x8h',
      sousTraitance: 0,
    });
    flash('Formulaire pret pour un nouveau scenario.');
  }

  function deleteSelected() {
    if (scenarios.length <= 1) {
      flash('Impossible de supprimer le dernier scenario.');
      return;
    }
    if (!window.confirm(`Supprimer ${selected.id} ?`)) return;
    const next = scenarios.filter((scenario) => scenario.id !== selected.id);
    persist(next, `${selected.id} supprime.`);
    setSelectedId(next[0].id);
  }

  function resetScenarios() {
    const initial = defaultScenarios(orders, centres, machines);
    persist(initial, 'Scenarios reinitialises depuis la BD locale.');
    setSelectedId(initial[0].id);
  }

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    setModal(null);
    flash('Reglages simulation sauvegardes.');
  }

  function exportReport() {
    const rows = [
      ['Scenario', 'Algo', 'Capacite', 'Sous-traitance', 'Makespan', 'Retards', 'Charge', 'TRS', 'Cout', 'Score'],
      ...scenarios.map((scenario) => [scenario.id, scenario.algo, scenario.capacite, `${scenario.sousTraitance}%`, `${scenario.makespan}j`, String(scenario.retards), `${scenario.charge}%`, `${scenario.trs}%`, String(scenario.cout), String(scenario.score)]),
    ];
    const blob = new Blob([rows.map((row) => row.join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'simulation-scenarios.csv';
    link.click();
    URL.revokeObjectURL(url);
    flash('Rapport comparatif exporte.');
  }

  return (
    <AppLayout>
      <Header title="Simulation de Scenarios" subtitle="Planificateur - What-if / Comparaison / Optimisation" searchValue={query} onSearch={setQuery} onRefresh={refreshData}/>
      <div className="space-y-6 p-6">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <KpiCard title="Scenarios" value={scenarios.length} icon={<Zap size={16}/>} color="#7c3aed" subtitle={backendStatus === 'connecte' ? 'Backend connecte' : 'Mode local'}/>
          <KpiCard title="Meilleur score" value={best.score} icon={<CheckCircle size={16}/>} color="#10b981" subtitle={best.id}/>
          <KpiCard title="Retards min" value={Math.min(...scenarios.map((scenario) => scenario.retards), 0)} icon={<CheckCircle size={16}/>} color="#10b981"/>
          <KpiCard title="TRS max" value={Math.max(...scenarios.map((scenario) => scenario.trs), 0)} unit="%" icon={<Zap size={16}/>} color="#2563eb"/>
        </div>

        <div className="card flex flex-wrap items-center gap-2 p-4">
          <div className={`rounded-lg px-3 py-2 text-xs font-bold ${backendStatus === 'connecte' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
            {backendStatus === 'connecte' ? 'Connecte BD/backend' : 'Mode localStorage'}
          </div>
          <span className="text-xs text-gray-500">Objectif: <b>{settings.objectif}</b> / Budget max: <b>{settings.budgetMax.toLocaleString()} EUR</b> / Charge cible: <b>{settings.chargeCible}%</b></span>
          <div className="ml-auto flex flex-wrap gap-2">
            <Btn variant="secondary" small onClick={refreshData}><RefreshCw size={12}/> Sync BD</Btn>
            <Btn variant="secondary" small onClick={() => setModal({ type: 'settings' })}><Settings size={12}/> Reglages</Btn>
            <Btn variant="secondary" small onClick={newScenario}><Plus size={12}/> Nouveau</Btn>
            <Btn variant="secondary" small onClick={resetScenarios}><RotateCcw size={12}/> Reset</Btn>
            <Btn variant="danger" small onClick={deleteSelected}><Trash2 size={12}/> Supprimer</Btn>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="card p-4">
            <SectionHeader title="Parametres what-if" action={<Btn variant="secondary" small onClick={duplicateScenario}><Copy size={12}/> Dupliquer</Btn>}/>
            <form onSubmit={runSimulation} className="space-y-3">
              <label className="grid gap-1 text-xs font-semibold text-gray-500">
                Nom du scenario
                <input value={draft.nom} onChange={(event) => setDraft({ ...draft, nom: event.target.value })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
              </label>
              <label className="grid gap-1 text-xs font-semibold text-gray-500">
                Algorithme
                <select value={draft.algo} onChange={(event) => setDraft({ ...draft, algo: event.target.value })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400">
                  <option>SPT</option><option>EDD</option><option>FIFO</option><option>Priorite Client</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-semibold text-gray-500">
                Horizon
                <select value={draft.horizon} onChange={(event) => setDraft({ ...draft, horizon: Number(event.target.value) })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400">
                  <option value={4}>4 semaines</option><option value={8}>8 semaines</option><option value={12}>12 semaines</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-semibold text-gray-500">
                Capacite
                <select value={draft.capacite} onChange={(event) => setDraft({ ...draft, capacite: event.target.value as Scenario['capacite'] })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400">
                  <option value="1x8h">1x8h</option><option value="2x8h">2x8h</option><option value="3x8h">3x8h</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-semibold text-gray-500">
                Sous-traitance (%)
                <input type="number" min={0} max={60} value={draft.sousTraitance} onChange={(event) => setDraft({ ...draft, sousTraitance: Number(event.target.value) })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
              </label>
              <button className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white ${simRunning ? 'bg-gray-400' : 'bg-blue-600 hover:bg-blue-700'}`}>
                <Play size={14}/>{simRunning ? 'Simulation en cours...' : 'Lancer simulation'}
              </button>
              <Btn variant="primary" className="w-full justify-center" onClick={optimize}><Zap size={14}/> Optimiser automatiquement</Btn>
            </form>
          </div>

          <div className="xl:col-span-2">
            <SectionHeader title="Scenarios disponibles" action={<Btn variant="secondary" small onClick={exportReport}><Download size={12}/> Rapport</Btn>}/>
            <div className="space-y-3">
              {filtered.map((scenario) => (
                <button key={scenario.id} onClick={() => setSelectedId(scenario.id)}
                  className={`w-full rounded-xl border bg-white p-4 text-left shadow-sm transition hover:border-blue-300 ${selectedId === scenario.id ? 'border-blue-400 bg-blue-50' : 'border-blue-100'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="h-3 w-3 rounded-full" style={{ background: scenario.color }}/>
                      <div>
                        <p className="text-sm font-bold text-navy-700">{scenario.id} - {scenario.nom}</p>
                        <p className="text-xs text-gray-500">{scenario.algo} / {scenario.horizon} sem / {scenario.capacite} / ST {scenario.sousTraitance}%</p>
                      </div>
                    </div>
                    {scenario.id === best.id && <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-700">Recommande</span>}
                  </div>
                  <div className="mt-3 grid grid-cols-5 gap-2">
                    <Metric label="Makespan" value={`${scenario.makespan}j`} color={scenario.makespan <= best.makespan ? '#10b981' : '#f59e0b'}/>
                    <Metric label="Retards" value={scenario.retards} color={scenario.retards === 0 ? '#10b981' : '#ef4444'}/>
                    <Metric label="Charge" value={`${scenario.charge}%`} color="#2563eb"/>
                    <Metric label="TRS" value={`${scenario.trs}%`} color="#10b981"/>
                    <Metric label="Score" value={scenario.score} color="#7c3aed"/>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div className="card p-4">
            <SectionHeader title="Comparaison KPI"/>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={compareData} barSize={18}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f4f9"/>
                <XAxis dataKey="name" tick={{fontSize:11}}/>
                <YAxis tick={{fontSize:11}}/>
                <Tooltip/>
                <Legend wrapperStyle={{fontSize:11}}/>
                <Bar dataKey="score" name="Score" fill="#7c3aed" radius={[3,3,0,0]}/>
                <Bar dataKey="trs" name="TRS" fill="#2563eb" radius={[3,3,0,0]}/>
                <Bar dataKey="charge" name="Charge" fill="#10b981" radius={[3,3,0,0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="card p-4">
            <SectionHeader title="Radar selection vs meilleur"/>
            <ResponsiveContainer width="100%" height={240}>
              <RadarChart data={radarData}>
                <PolarGrid/>
                <PolarAngleAxis dataKey="kpi" tick={{fontSize:10}}/>
                <Radar name={selected.id} dataKey="selected" stroke="#2563eb" fill="#2563eb" fillOpacity={0.15}/>
                <Radar name={best.id} dataKey="best" stroke="#10b981" fill="#10b981" fillOpacity={0.2}/>
                <Tooltip/>
                <Legend wrapperStyle={{fontSize:10}}/>
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card border-green-200 bg-green-50/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-navy-700">Scenario recommande: {best.id} - {best.nom}</p>
              <p className="text-xs text-gray-600">Score {best.score} / Makespan {best.makespan}j / Retards {best.retards} / TRS {best.trs}% / Cout {best.cout.toLocaleString()} EUR</p>
            </div>
            <div className="flex gap-2">
              <Btn variant="secondary" small onClick={() => setModal({ type: 'detail', scenario: selected })}>Detail selection</Btn>
              <Btn variant="primary" small onClick={applyScenario}><CheckCircle size={12}/> Appliquer</Btn>
            </div>
          </div>
        </div>
      </div>

      {modal?.type === 'detail' && (
        <Modal title={`${modal.scenario.id} - ${modal.scenario.nom}`} onClose={() => setModal(null)}>
          <div className="grid gap-3 text-sm">
            <p><b>Algorithme:</b> {modal.scenario.algo}</p>
            <p><b>Horizon:</b> {modal.scenario.horizon} semaines</p>
            <p><b>Capacite:</b> {modal.scenario.capacite}</p>
            <p><b>Sous-traitance:</b> {modal.scenario.sousTraitance}%</p>
            <p><b>Makespan:</b> {modal.scenario.makespan} jours</p>
            <p><b>Retards:</b> {modal.scenario.retards}</p>
            <p><b>Score:</b> {modal.scenario.score}</p>
          </div>
        </Modal>
      )}

      {modal?.type === 'settings' && (
        <Modal title="Reglages simulation" onClose={() => setModal(null)}>
          <form onSubmit={saveSettings} className="grid gap-3">
            <label className="grid gap-1 text-xs font-semibold text-gray-500">
              Objectif d'optimisation
              <select value={settings.objectif} onChange={(event) => setSettings({ ...settings, objectif: event.target.value as SimulationSettings['objectif'] })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400">
                <option value="equilibre">Equilibre</option>
                <option value="delai">Delai minimum</option>
                <option value="cout">Cout minimum</option>
                <option value="trs">TRS maximum</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-semibold text-gray-500">
              Budget maximum
              <input type="number" min={0} value={settings.budgetMax} onChange={(event) => setSettings({ ...settings, budgetMax: Number(event.target.value) })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
            </label>
            <label className="grid gap-1 text-xs font-semibold text-gray-500">
              Retards maximum
              <input type="number" min={0} value={settings.retardMax} onChange={(event) => setSettings({ ...settings, retardMax: Number(event.target.value) })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
            </label>
            <label className="grid gap-1 text-xs font-semibold text-gray-500">
              Charge cible (%)
              <input type="number" min={1} max={120} value={settings.chargeCible} onChange={(event) => setSettings({ ...settings, chargeCible: Number(event.target.value) })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
            </label>
            <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700">Enregistrer les reglages</button>
          </form>
        </Modal>
      )}
    </AppLayout>
  );
}

function Metric({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="rounded-lg bg-gray-50 p-2 text-center">
      <p className="text-[11px] text-gray-400">{label}</p>
      <p className="text-sm font-bold" style={{ color }}>{value}</p>
    </div>
  );
}
