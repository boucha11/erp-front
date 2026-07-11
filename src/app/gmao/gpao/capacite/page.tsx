'use client';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { KpiCard, Btn, SectionHeader, ProgressBar } from '@/gpao/components/ui';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, LineChart, Line } from 'recharts';
import { AlertTriangle, Camera, CheckCircle, Download, Eye, History, MoreVertical, Plus, RefreshCw, Settings, UserPlus, X } from 'lucide-react';
import { CENTRES_CHARGE, MACHINES, MAIN_OEUVRE } from '@/gpao/lib/data';
import { gmaoApi } from '@/gpao/lib/api';
import { nextSkuFromList } from '@/gpao/lib/sku';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { CentreCharge, Machine, MainOeuvre } from '@/gpao/types';

const CENTRES_STORAGE_KEY = 'gpao_centres_charge';
const MACHINES_STORAGE_KEY = 'gpao_machines';
const MAIN_OEUVRE_STORAGE_KEY = 'gpao_main_oeuvre';
const ORDERS_STORAGE_KEY = 'gpao_ordres_fabrication';

const WEEK_KEYS = ['S17', 'S18', 'S19', 'S20', 'S21', 'S22'];

type CapacityRow = {
  centre: string;
  charge: number;
  capacite: number;
  equipes: number;
  machines: number;
  statut: 'Surcharge' | 'Critique' | 'Normal' | 'Sous-charge';
};

type ModalState =
  | { type: 'simulation' }
  | { type: 'calendar'; centre: CapacityRow }
  | { type: 'viewCentre'; centre: CapacityRow }
  | { type: 'history'; title: string; name: string; details: string[] }
  | { type: 'capture'; title: string; name: string }
  | { type: 'addMachine'; centre: string }
  | { type: 'addWorker'; centre: string }
  | { type: 'newCentre' }
  | null;

function normalizeCentreName(value: string) {
  return value || 'General';
}

function statusFor(load: number): CapacityRow['statut'] {
  if (load > 100) return 'Surcharge';
  if (load >= 90) return 'Critique';
  if (load < 60) return 'Sous-charge';
  return 'Normal';
}

function colorFor(load: number) {
  if (load > 100) return '#ef4444';
  if (load >= 90) return '#f59e0b';
  if (load < 60) return '#64748b';
  return '#10b981';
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

function ActionMenu({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute right-0 top-10 z-20 w-44 overflow-hidden rounded-lg border border-blue-100 bg-white py-1 text-xs font-semibold shadow-xl">
      {children}
    </div>
  );
}

function MenuItem({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-2 px-3 py-2 text-left text-gray-600 hover:bg-blue-50 hover:text-blue-700">
      {children}
    </button>
  );
}

export default function CapacitePage() {
  const [tab, setTab] = useState<'vue' | 'detail' | 'calendrier'>('vue');
  const [centres, setCentres] = useState<CentreCharge[]>(CENTRES_CHARGE);
  const [machines, setMachines] = useState<Machine[]>(MACHINES);
  const [mainOeuvre, setMainOeuvre] = useState<MainOeuvre[]>(MAIN_OEUVRE);
  const [selectedCentre, setSelectedCentre] = useState('Tous');
  const [backendStatus, setBackendStatus] = useState<'connecte' | 'local'>('local');
  const [success, setSuccess] = useState('');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<ModalState>(null);
  const [openMenu, setOpenMenu] = useState('');
  const [simulationBoost, setSimulationBoost] = useState(0);
  const [newCentre, setNewCentre] = useState({ idCentre: '', nom: '', capacite: 100 });
  const [newMachine, setNewMachine] = useState({ machineId: '', statut: 'En service' as Machine['statut'], heuresTravaillees: 0, trs: 85 });
  const [newWorker, setNewWorker] = useState({ workerId: '', machineId: '', heuresSemaine: 40 });

  useEffect(() => {
    refreshData();
  }, []);

  async function refreshData() {
    const storedCentres = localStorage.getItem(CENTRES_STORAGE_KEY);
    const storedMachines = localStorage.getItem(MACHINES_STORAGE_KEY);
    const storedMainOeuvre = localStorage.getItem(MAIN_OEUVRE_STORAGE_KEY);
    if (storedCentres) setCentres(JSON.parse(storedCentres) as CentreCharge[]);
    if (storedMachines) setMachines(JSON.parse(storedMachines) as Machine[]);
    if (storedMainOeuvre) setMainOeuvre(JSON.parse(storedMainOeuvre) as MainOeuvre[]);

    try {
      const [centresResponse, machinesResponse] = await Promise.all([
        gmaoApi.centresCharge(),
        gmaoApi.machines(),
      ]);
      const nextCentres = centresResponse.data.length ? centresResponse.data : CENTRES_CHARGE;
      const nextMachines = machinesResponse.data.length ? machinesResponse.data : MACHINES;
      setCentres(nextCentres);
      setMachines(nextMachines);
      localStorage.setItem(CENTRES_STORAGE_KEY, JSON.stringify(nextCentres));
      localStorage.setItem(MACHINES_STORAGE_KEY, JSON.stringify(nextMachines));
      setBackendStatus('connecte');
      flash('Capacite synchronisee avec le backend.');
    } catch {
      setCentres(storedCentres ? JSON.parse(storedCentres) as CentreCharge[] : CENTRES_CHARGE);
      setMachines(storedMachines ? JSON.parse(storedMachines) as Machine[] : MACHINES);
      setMainOeuvre(storedMainOeuvre ? JSON.parse(storedMainOeuvre) as MainOeuvre[] : MAIN_OEUVRE);
      setBackendStatus('local');
      flash('Backend indisponible: donnees locales chargees.');
    }
  }

  function flash(message: string) {
    setSuccess(message);
    setTimeout(() => setSuccess(''), 3000);
  }

  const centreNames = useMemo(() => {
    const fromCentres = centres.map((centre) => centre.nom);
    const fromMachines = machines.map((machine) => normalizeCentreName(machine.centreCharge));
    return Array.from(new Set([...fromCentres, ...fromMachines].filter(Boolean)));
  }, [centres, machines]);

  const capacityRows = useMemo<CapacityRow[]>(() => {
    return centreNames.map((centreName) => {
      const centre = centres.find((item) => item.nom === centreName);
      const centreMachines = machines.filter((machine) => normalizeCentreName(machine.centreCharge) === centreName);
      const baseCapacity = centre?.capacite || Math.max(80, centreMachines.length * 80);
      const machineHours = centreMachines.reduce((sum, machine) => sum + (machine.heuresTravaillees || 0), 0);
      const producedLoad = centreMachines.reduce((sum, machine) => sum + ((machine.piecesProduites || 0) / 12), 0);
      const orderLoad = readOrderLoad(centreName);
      const rawLoad = machineHours + producedLoad + orderLoad + simulationBoost;
      const loadPercent = Math.round((rawLoad / Math.max(1, baseCapacity)) * 100);
      return {
        centre: centreName,
        charge: loadPercent,
        capacite: baseCapacity,
        equipes: Math.max(1, Math.ceil(centreMachines.length / 2)),
        machines: centreMachines.length,
        statut: statusFor(loadPercent),
      };
    });
  }, [centreNames, centres, machines, simulationBoost]);

  function readOrderLoad(centreName: string) {
    try {
      const orders = JSON.parse(localStorage.getItem(ORDERS_STORAGE_KEY) || '[]') as Array<{ produit: string; quantite: number; statut: string }>;
      const active = orders.filter((order) => order.statut === 'En cours' || order.statut === 'En attente');
      const centerFactor = centreName.toLowerCase().includes('assembl') ? 0.9 : centreName.toLowerCase().includes('soud') ? 0.7 : 1;
      return active.reduce((sum, order) => sum + (order.quantite || 0) * centerFactor * 0.4, 0);
    } catch {
      return 0;
    }
  }

  const selectedRows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const byCentre = selectedCentre === 'Tous' ? capacityRows : capacityRows.filter((row) => row.centre === selectedCentre);
    if (!needle) return byCentre;
    return byCentre.filter((row) => row.centre.toLowerCase().includes(needle) || row.statut.toLowerCase().includes(needle));
  }, [capacityRows, query, selectedCentre]);

  const weeklyData = useMemo(() => {
    const rows = selectedRows.length ? selectedRows : capacityRows;
    return WEEK_KEYS.map((week, index) => {
      const item: Record<string, string | number> = { sem: week, capacite: 100 };
      rows.forEach((row) => {
        const key = row.centre.toLowerCase().replace(/[^a-z0-9]/g, '');
        item[key] = Math.max(10, Math.min(135, row.charge + (index - 2) * 5));
      });
      return item;
    });
  }, [capacityRows, selectedRows]);

  const surcharges = selectedRows.filter((row) => row.charge > 100).length;
  const critiques = selectedRows.filter((row) => row.charge >= 90 && row.charge <= 100).length;
  const sousCharges = selectedRows.filter((row) => row.charge < 60).length;

  function resolveOverload() {
    setSimulationBoost((value) => Math.max(value - 20, -40));
    flash('Simulation de reequiilibrage appliquee.');
  }

  function exportCsv() {
    const rows = [['Centre', 'Charge', 'Capacite', 'Equipes', 'Machines', 'Statut'], ...selectedRows.map((row) => [
      row.centre,
      `${row.charge}%`,
      String(row.capacite),
      String(row.equipes),
      String(row.machines),
      row.statut,
    ])];
    const blob = new Blob([rows.map((row) => row.join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'capacite-centres.csv';
    link.click();
    URL.revokeObjectURL(url);
    flash('Export capacite genere.');
  }

  function nextCentreCode() {
    return nextSkuFromList('CC', centres.map((centre) => centre.idCentre));
  }

  function openNewCentre() {
    setNewCentre({ idCentre: nextCentreCode(), nom: '', capacite: 100 });
    setModal({ type: 'newCentre' });
  }

  async function createCentre(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const centre: CentreCharge = { ...newCentre, machines: [] };
    const next = [...centres, centre];
    setCentres(next);
    localStorage.setItem(CENTRES_STORAGE_KEY, JSON.stringify(next));
    setSelectedCentre(centre.nom);
    setModal(null);
    flash('Centre ajoute localement.');
    try {
      await gmaoApi.createCentreCharge(centre);
      flash('Centre ajoute et synchronise backend.');
    } catch {
      flash('Centre ajoute localement, backend indisponible.');
    }
  }

  function addMachine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (modal?.type !== 'addMachine') return;
    const nextMachines = machines.map((machine) => (
      machine.idMachine === newMachine.machineId
        ? {
            ...machine,
            centreCharge: modal.centre,
            statut: newMachine.statut,
            trs: newMachine.trs,
            heuresTravaillees: newMachine.heuresTravaillees,
          }
        : machine
    ));
    setMachines(nextMachines);
    localStorage.setItem(MACHINES_STORAGE_KEY, JSON.stringify(nextMachines));
    setNewMachine({ machineId: '', statut: 'En service', heuresTravaillees: 0, trs: 85 });
    setModal(null);
    flash(`Machine affectee au centre ${modal.centre}.`);
  }

  function addWorker(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (modal?.type !== 'addWorker') return;
    const nextMainOeuvre = mainOeuvre.map((worker) => (
      worker.id === newWorker.workerId
        ? { ...worker, machineId: newWorker.machineId, heuresSemaine: newWorker.heuresSemaine, statut: 'Actif' as const }
        : worker
    ));
    setMainOeuvre(nextMainOeuvre);
    localStorage.setItem(MAIN_OEUVRE_STORAGE_KEY, JSON.stringify(nextMainOeuvre));
    setNewWorker({ workerId: '', machineId: '', heuresSemaine: 40 });
    setModal(null);
    flash(`Main d'oeuvre affectee au centre ${modal.centre}.`);
  }

  function machinesForCentre(centre: string) {
    return machines.filter((machine) => normalizeCentreName(machine.centreCharge) === centre);
  }

  function workersForCentre(centre: string) {
    const ids = new Set(machinesForCentre(centre).map((machine) => machine.idMachine));
    return mainOeuvre.filter((worker) => ids.has(worker.machineId));
  }

  function applySimulation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setModal(null);
    flash('Simulation appliquee.');
  }

  return (
    <AppLayout>
      <Header title="Gestion Capacite (CRP)" subtitle="Charge previsionnelle connectee centres / backend" searchValue={query} onSearch={setQuery} onRefresh={refreshData}/>
      <div className="space-y-6 p-6">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <KpiCard title="Centres affiches" value={selectedRows.length} icon={<Settings size={16}/>} color="#1a3a5c" subtitle={backendStatus === 'connecte' ? 'Backend connecte' : 'Mode local'}/>
          <KpiCard title="Surcharges" value={surcharges} icon={<AlertTriangle size={16}/>} color="#ef4444" subtitle="Charge > 100%"/>
          <KpiCard title="Zones critiques" value={critiques} icon={<AlertTriangle size={16}/>} color="#f59e0b" subtitle="90-100%"/>
          <KpiCard title="Sous-charges" value={sousCharges} icon={<CheckCircle size={16}/>} color="#10b981" subtitle="Charge < 60%"/>
        </div>

        <div className="card flex flex-wrap items-center gap-3 p-4">
          <label className="flex items-center gap-2 text-xs font-semibold text-gray-500">
            Centre
            <select value={selectedCentre} onChange={(event) => setSelectedCentre(event.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-700 outline-none focus:border-blue-400">
              <option>Tous</option>
              {centreNames.map((centre) => <option key={centre}>{centre}</option>)}
            </select>
          </label>
          <div className={`rounded-lg px-3 py-2 text-xs font-bold ${backendStatus === 'connecte' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
            {backendStatus === 'connecte' ? 'Connecte backend/BD' : 'Backend non connecte'}
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <Btn variant="secondary" small onClick={refreshData}><RefreshCw size={12}/> Synchroniser</Btn>
            <Btn variant="secondary" small onClick={() => setModal({ type: 'simulation' })}>Simulation what-if</Btn>
            <Btn variant="secondary" small onClick={exportCsv}><Download size={12}/> Export</Btn>
            <Btn variant="primary" small onClick={openNewCentre}>+ Nouveau centre</Btn>
          </div>
        </div>

        {surcharges > 0 && (
          <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
            <AlertTriangle size={18} className="flex-shrink-0 text-red-500"/>
            <div className="flex-1">
              <p className="text-sm font-bold text-red-700">Surcharge detectee sur {surcharges} centre(s)</p>
              <p className="mt-0.5 text-xs text-red-600">{selectedRows.filter((row) => row.charge > 100).map((row) => `${row.centre}: ${row.charge}%`).join(' / ')}</p>
            </div>
            <Btn variant="danger" small onClick={resolveOverload}>Resoudre</Btn>
          </div>
        )}

        <div className="flex w-fit gap-1 rounded-lg bg-gray-100 p-1">
          {(['vue','detail','calendrier'] as const).map((item) => (
            <button key={item} onClick={() => setTab(item)}
              className={`rounded-md px-4 py-1.5 text-xs font-medium transition-all ${tab === item ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
              {item === 'vue' ? 'Vue globale' : item === 'detail' ? 'Detail centres' : 'Calendriers'}
            </button>
          ))}
        </div>

        {tab === 'vue' && (
          <>
            <div className="card p-4">
              <SectionHeader title={`Charge previsionnelle - ${selectedCentre === 'Tous' ? 'tous les centres' : selectedCentre}`}/>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={weeklyData} barSize={18}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f4f9"/>
                  <XAxis dataKey="sem" tick={{fontSize:11}}/>
                  <YAxis domain={[0, 140]} tick={{fontSize:11}} unit="%"/>
                  <Tooltip formatter={(value) => [`${value}%`]}/>
                  <Legend wrapperStyle={{fontSize:11}}/>
                  {selectedRows.map((row, index) => (
                    <Bar key={row.centre} dataKey={row.centre.toLowerCase().replace(/[^a-z0-9]/g, '')} name={row.centre} fill={colorFor(row.charge)} radius={[3,3,0,0]} fillOpacity={0.82 - index * 0.05}/>
                  ))}
                  <Bar dataKey="capacite" name="Capacite max" fill="#94a3b8" radius={[3,3,0,0]} fillOpacity={0.25}/>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {selectedRows.map((row) => {
                const color = colorFor(row.charge);
                return (
                  <div key={row.centre} className="card relative p-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold" style={{color:'#1a3a5c'}}>{row.centre}</p>
                      <div className="flex items-center gap-2">
                        <span className={`rounded px-2 py-0.5 text-xs font-semibold ${
                          row.statut === 'Surcharge' ? 'bg-red-100 text-red-700' :
                          row.statut === 'Critique' ? 'bg-amber-100 text-amber-700' :
                          row.statut === 'Sous-charge' ? 'bg-gray-100 text-gray-500' :
                          'bg-green-100 text-green-700'
                        }`}>{row.statut}</span>
                        <button onClick={() => setOpenMenu(openMenu === `centre-${row.centre}` ? '' : `centre-${row.centre}`)} className="rounded-lg border border-blue-100 p-1.5 text-blue-700 hover:bg-blue-50">
                          <MoreVertical size={15}/>
                        </button>
                      </div>
                      {openMenu === `centre-${row.centre}` && (
                        <ActionMenu>
                          <MenuItem onClick={() => { setModal({ type: 'viewCentre', centre: row }); setOpenMenu(''); }}><Eye size={13}/> Voir</MenuItem>
                          <MenuItem onClick={() => { setModal({ type: 'calendar', centre: row }); setOpenMenu(''); }}><Settings size={13}/> Calendrier</MenuItem>
                          <MenuItem onClick={() => { setModal({ type: 'addMachine', centre: row.centre }); setOpenMenu(''); }}><Plus size={13}/> Ajouter machine</MenuItem>
                          <MenuItem onClick={() => { setModal({ type: 'addWorker', centre: row.centre }); setOpenMenu(''); }}><UserPlus size={13}/> Ajouter main d'oeuvre</MenuItem>
                        </ActionMenu>
                      )}
                    </div>
                    <div className="mb-2 text-3xl font-bold" style={{color}}>{row.charge}%</div>
                    <ProgressBar value={Math.min(row.charge, 100)} color={color}/>
                    <div className="mt-3 flex justify-between text-xs text-gray-500">
                      <span>{row.equipes} equipe(s)</span>
                      <span>{row.machines} machine(s)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === 'detail' && (
          <div className="card p-4">
            <SectionHeader title="Detail centres de charge"/>
            <div className="overflow-x-auto rounded-xl border border-blue-100">
              <table className="data-table">
                <thead>
                  <tr><th>Centre</th><th>Charge</th><th>Capacite</th><th>Equipes</th><th>Machines</th><th>Statut</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {selectedRows.map((row) => (
                    <tr key={row.centre}>
                      <td><span className="font-semibold">{row.centre}</span></td>
                      <td><div className="w-32"><ProgressBar value={Math.min(row.charge, 100)} color={colorFor(row.charge)}/></div></td>
                      <td>{row.capacite} h/sem</td>
                      <td>{row.equipes}</td>
                      <td>{row.machines}</td>
                      <td><span className="font-semibold" style={{ color: colorFor(row.charge) }}>{row.statut}</span></td>
                      <td>
                        <div className="relative">
                          <button onClick={() => setOpenMenu(openMenu === `detail-${row.centre}` ? '' : `detail-${row.centre}`)} className="rounded-lg border border-blue-100 p-2 text-blue-700 hover:bg-blue-50">
                            <MoreVertical size={15}/>
                          </button>
                          {openMenu === `detail-${row.centre}` && (
                            <ActionMenu>
                              <MenuItem onClick={() => { setModal({ type: 'viewCentre', centre: row }); setOpenMenu(''); }}><Eye size={13}/> Voir</MenuItem>
                              <MenuItem onClick={() => { setModal({ type: 'calendar', centre: row }); setOpenMenu(''); }}><Settings size={13}/> Calendrier</MenuItem>
                              <MenuItem onClick={() => { setModal({ type: 'addMachine', centre: row.centre }); setOpenMenu(''); }}><Plus size={13}/> Ajouter machine</MenuItem>
                              <MenuItem onClick={() => { setModal({ type: 'addWorker', centre: row.centre }); setOpenMenu(''); }}><UserPlus size={13}/> Ajouter main d'oeuvre</MenuItem>
                            </ActionMenu>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="rounded-xl border border-blue-100 p-4">
                <SectionHeader title="Etat machines"/>
                <div className="grid gap-3">
                  {selectedRows.flatMap((row) => machinesForCentre(row.centre)).map((machine) => (
                    <div key={machine.idMachine} className="relative flex items-center justify-between rounded-lg bg-gray-50 p-3">
                      <div>
                        <p className="text-sm font-bold text-gray-800">{machine.nom}</p>
                        <p className="text-xs text-gray-500">{machine.centreCharge} · TRS {machine.trs || 0}% · {machine.heuresTravaillees || 0}h</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`rounded px-2 py-1 text-xs font-bold ${machine.statut === 'En service' ? 'bg-green-100 text-green-700' : machine.statut === 'En panne' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{machine.statut}</span>
                        <button onClick={() => setOpenMenu(openMenu === `machine-${machine.idMachine}` ? '' : `machine-${machine.idMachine}`)} className="rounded-lg border border-blue-100 p-1.5 text-blue-700 hover:bg-blue-50">
                          <MoreVertical size={15}/>
                        </button>
                      </div>
                      {openMenu === `machine-${machine.idMachine}` && (
                        <ActionMenu>
                          <MenuItem onClick={() => { setModal({ type: 'history', title: 'Historique machine', name: machine.nom, details: [`Statut: ${machine.statut}`, `Centre: ${machine.centreCharge}`, `TRS: ${machine.trs || 0}%`, `Heures: ${machine.heuresTravaillees || 0}h`] }); setOpenMenu(''); }}><History size={13}/> Historique</MenuItem>
                          <MenuItem onClick={() => { setModal({ type: 'capture', title: 'Capture machine', name: machine.nom }); setOpenMenu(''); }}><Camera size={13}/> Capture</MenuItem>
                        </ActionMenu>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-blue-100 p-4">
                <SectionHeader title="Etat main d'oeuvre"/>
                <div className="grid gap-3">
                  {selectedRows.flatMap((row) => workersForCentre(row.centre)).map((worker) => {
                    const machine = machines.find((item) => item.idMachine === worker.machineId);
                    return (
                      <div key={worker.id} className="relative flex items-center justify-between rounded-lg bg-gray-50 p-3">
                        <div>
                          <p className="text-sm font-bold text-gray-800">{worker.prenom} {worker.nom}</p>
                          <p className="text-xs text-gray-500">{worker.poste} · {machine?.nom || 'Non assigne'} · {worker.heuresSemaine}h</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-blue-100 px-2 py-1 text-xs font-bold text-blue-700">{worker.statut}</span>
                          <button onClick={() => setOpenMenu(openMenu === `worker-${worker.id}` ? '' : `worker-${worker.id}`)} className="rounded-lg border border-blue-100 p-1.5 text-blue-700 hover:bg-blue-50">
                            <MoreVertical size={15}/>
                          </button>
                        </div>
                        {openMenu === `worker-${worker.id}` && (
                          <ActionMenu>
                            <MenuItem onClick={() => { setModal({ type: 'history', title: 'Historique main d oeuvre', name: `${worker.prenom} ${worker.nom}`, details: [`Poste: ${worker.poste}`, `Equipe: ${worker.equipe}`, `Machine: ${machine?.nom || 'Non assigne'}`, `Presence: ${worker.presence}%`] }); setOpenMenu(''); }}><History size={13}/> Historique</MenuItem>
                            <MenuItem onClick={() => { setModal({ type: 'capture', title: 'Capture main d oeuvre', name: `${worker.prenom} ${worker.nom}` }); setOpenMenu(''); }}><Camera size={13}/> Capture</MenuItem>
                          </ActionMenu>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'calendrier' && (
          <div className="card p-4">
            <SectionHeader title="Calendriers usine"/>
            <div className="overflow-x-auto rounded-xl border border-blue-100">
              <table className="data-table">
                <thead>
                  <tr><th>Centre</th><th>Lundi</th><th>Mardi</th><th>Mercredi</th><th>Jeudi</th><th>Vendredi</th><th>Week-end</th></tr>
                </thead>
                <tbody>
                  {selectedRows.map((row) => (
                    <tr key={row.centre}>
                      <td><span className="font-semibold">{row.centre}</span></td>
                      {['2x8h','2x8h','2x8h','2x8h','2x8h', row.charge > 100 ? '1x8h' : '-'].map((value, index) => (
                        <td key={index}><span className={`rounded px-2 py-1 text-xs font-medium ${value === '-' ? 'text-gray-300' : 'bg-blue-50 text-blue-700'}`}>{value}</span></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {modal?.type === 'simulation' && (
        <Modal title="Simulation capacite" onClose={() => setModal(null)}>
          <form onSubmit={applySimulation} className="grid gap-3">
            <label className="grid gap-1 text-xs font-semibold text-gray-500">
              Variation de charge (%)
              <input type="number" value={simulationBoost} onChange={(event) => setSimulationBoost(Number(event.target.value))} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
            </label>
            <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700">Appliquer</button>
          </form>
        </Modal>
      )}

      {modal?.type === 'calendar' && (
        <Modal title={`Calendrier - ${modal.centre.centre}`} onClose={() => setModal(null)}>
          <div className="grid gap-3 text-sm">
            <p><b>Charge:</b> {modal.centre.charge}%</p>
            <p><b>Capacite:</b> {modal.centre.capacite} h/semaine</p>
            <p><b>Machines:</b> {modal.centre.machines}</p>
            <p><b>Statut:</b> {modal.centre.statut}</p>
            <div className="mt-2 grid grid-cols-6 gap-2 text-center text-xs">
              {['Lun','Mar','Mer','Jeu','Ven','Sam'].map((day, index) => (
                <div key={day} className="rounded-lg bg-blue-50 p-2 font-bold text-blue-700">
                  <p>{day}</p>
                  <p className="mt-1 text-[11px] text-blue-500">{index === 5 && modal.centre.charge < 100 ? '-' : '2x8h'}</p>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}

      {modal?.type === 'viewCentre' && (
        <Modal title={`Voir centre - ${modal.centre.centre}`} onClose={() => setModal(null)}>
          <div className="grid gap-3 text-sm">
            <div className="rounded-lg bg-blue-50 p-3">
              <p className="text-xs font-semibold text-blue-500">Charge previsionnelle</p>
              <p className="text-2xl font-bold text-blue-700">{modal.centre.charge}%</p>
            </div>
            <p><b>Capacite:</b> {modal.centre.capacite} h/semaine</p>
            <p><b>Equipes:</b> {modal.centre.equipes}</p>
            <p><b>Machines:</b> {modal.centre.machines}</p>
            <p><b>Main d'oeuvre:</b> {workersForCentre(modal.centre.centre).length}</p>
            <p><b>Statut:</b> {modal.centre.statut}</p>
          </div>
        </Modal>
      )}

      {modal?.type === 'history' && (
        <Modal title={modal.title} onClose={() => setModal(null)}>
          <div className="grid gap-3 text-sm">
            <p className="font-bold text-navy-700">{modal.name}</p>
            {modal.details.map((item) => (
              <div key={item} className="rounded-lg bg-gray-50 px-3 py-2 text-gray-600">{item}</div>
            ))}
          </div>
        </Modal>
      )}

      {modal?.type === 'capture' && (
        <Modal title={modal.title} onClose={() => setModal(null)}>
          <div className="grid gap-3 text-sm">
            <div className="rounded-lg border border-dashed border-blue-200 bg-blue-50 p-6 text-center">
              <Camera size={24} className="mx-auto mb-2 text-blue-600"/>
              <p className="font-bold text-blue-700">{modal.name}</p>
              <p className="mt-1 text-xs text-blue-500">Capture enregistree localement pour consultation atelier.</p>
            </div>
            <button onClick={() => { setModal(null); flash('Capture ajoutee.'); }} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700">Valider capture</button>
          </div>
        </Modal>
      )}

      {modal?.type === 'addMachine' && (
        <Modal title={`Ajouter machine - ${modal.centre}`} onClose={() => setModal(null)}>
          <form onSubmit={addMachine} className="grid gap-3">
            <select required value={newMachine.machineId} onChange={(event) => {
              const machine = machines.find((item) => item.idMachine === event.target.value);
              setNewMachine({
                ...newMachine,
                machineId: event.target.value,
                statut: machine?.statut || newMachine.statut,
                heuresTravaillees: machine?.heuresTravaillees || 0,
                trs: machine?.trs || 0,
              });
            }} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400">
              <option value="">Selectionner machine depuis BD</option>
              {machines.map((machine) => (
                <option key={machine.idMachine} value={machine.idMachine}>{machine.nom} - {machine.centreCharge}</option>
              ))}
            </select>
            <select value={newMachine.statut} onChange={(event) => setNewMachine({ ...newMachine, statut: event.target.value as Machine['statut'] })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400">
              <option>En service</option>
              <option>En panne</option>
              <option>En maintenance</option>
              <option>Arrêt</option>
            </select>
            <input type="number" min={0} placeholder="Heures travaillees" value={newMachine.heuresTravaillees} onChange={(event) => setNewMachine({ ...newMachine, heuresTravaillees: Number(event.target.value) })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
            <input type="number" min={0} max={100} placeholder="TRS" value={newMachine.trs} onChange={(event) => setNewMachine({ ...newMachine, trs: Number(event.target.value) })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
            <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700">Affecter machine</button>
          </form>
        </Modal>
      )}

      {modal?.type === 'addWorker' && (
        <Modal title={`Ajouter main d'oeuvre - ${modal.centre}`} onClose={() => setModal(null)}>
          <form onSubmit={addWorker} className="grid gap-3">
            <select required value={newWorker.workerId} onChange={(event) => {
              const worker = mainOeuvre.find((item) => item.id === event.target.value);
              setNewWorker({ ...newWorker, workerId: event.target.value, machineId: worker?.machineId || newWorker.machineId, heuresSemaine: worker?.heuresSemaine || newWorker.heuresSemaine });
            }} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400">
              <option value="">Selectionner main d'oeuvre depuis BD</option>
              {mainOeuvre.map((worker) => (
                <option key={worker.id} value={worker.id}>{worker.prenom} {worker.nom} - {worker.poste}</option>
              ))}
            </select>
            <select required value={newWorker.machineId} onChange={(event) => setNewWorker({ ...newWorker, machineId: event.target.value })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400">
              <option value="">Machine affectee</option>
              {machinesForCentre(modal.centre).map((machine) => <option key={machine.idMachine} value={machine.idMachine}>{machine.nom}</option>)}
            </select>
            <input type="number" min={1} placeholder="Heures semaine" value={newWorker.heuresSemaine} onChange={(event) => setNewWorker({ ...newWorker, heuresSemaine: Number(event.target.value) })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
            <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700">Affecter main d'oeuvre</button>
          </form>
        </Modal>
      )}

      {modal?.type === 'newCentre' && (
        <Modal title="Nouveau centre" onClose={() => setModal(null)}>
          <form onSubmit={createCentre} className="grid gap-3">
            <label className="grid gap-1 text-xs font-semibold text-gray-500">
              Code automatique
              <input required readOnly value={newCentre.idCentre} className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-bold text-gray-700 outline-none"/>
            </label>
            <input required placeholder="Nom centre" value={newCentre.nom} onChange={(event) => setNewCentre({ ...newCentre, nom: event.target.value })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
            <input required type="number" min={1} placeholder="Capacite h/semaine" value={newCentre.capacite} onChange={(event) => setNewCentre({ ...newCentre, capacite: Number(event.target.value) })} className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
            <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700">Enregistrer</button>
          </form>
        </Modal>
      )}
    </AppLayout>
  );
}
