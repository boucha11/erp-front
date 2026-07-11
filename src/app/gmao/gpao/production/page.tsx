'use client';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { StatusBadge, ProgressBar, TrsGauge, Btn, SectionHeader, KpiCard } from '@/gpao/components/ui';
import { Activity, Play, AlertTriangle, QrCode, CheckCircle, PackageCheck, X } from 'lucide-react';
import { ORDRES_FABRICATION, MACHINES, CHART_TRS } from '@/gpao/lib/data';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import type { OrdreFabrication, StatutOF } from '@/gpao/types';

const OF_STORAGE_KEY = 'gpao_ordres_fabrication';
const PROD_STORAGE_KEY = 'gpao_production_entries';
const ANOMALY_STORAGE_KEY = 'gpao_production_anomalies';
const GLOBAL_ANOMALY_STORAGE_KEY = 'gpao_anomalies';
const MAIN_OEUVRE_ANOMALY_STORAGE_KEY = 'gpao_main_oeuvre_anomalies';
const MAIN_OEUVRE_ANOMALY_EVENT = 'gpao_main_oeuvre_anomalies_changed';
const QUALITY_NC_STORAGE_KEY = 'gpao_quality_nc';
const QUALITY_EVENT = 'gpao_quality_nc_changed';

type ProductionEntry = {
  id: string;
  ofId: string;
  produit: string;
  quantite: number;
  rebuts: number;
  causeRebut: string;
  date: string;
};

type Anomaly = {
  id: string;
  machine: string;
  ofId?: string;
  description: string;
  date: string;
  statut: 'Ouverte' | 'En cours' | 'Clôturée';
};

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 px-4">
      <div className="w-full max-w-md rounded-lg bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-blue-100 px-5 py-4">
          <h3 className="text-sm font-bold text-navy-700">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><X size={16}/></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export default function ProductionPage() {
  const [orders, setOrders] = useState<OrdreFabrication[]>(ORDRES_FABRICATION);
  const [activeOF, setActiveOF] = useState<string>('OF-2401');
  const [query, setQuery] = useState('');
  const [produced, setProduced] = useState(0);
  const [scrap, setScrap] = useState(0);
  const [scrapCause, setScrapCause] = useState('-');
  const [machine, setMachine] = useState(MACHINES[0]?.nom || '');
  const [anomalyText, setAnomalyText] = useState('');
  const [entries, setEntries] = useState<ProductionEntry[]>([]);
  const [anomalies, setAnomalies] = useState<Anomaly[]>([]);
  const [success, setSuccess] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    const storedOrders = localStorage.getItem(OF_STORAGE_KEY);
    if (storedOrders) setOrders(JSON.parse(storedOrders) as OrdreFabrication[]);
    const storedEntries = localStorage.getItem(PROD_STORAGE_KEY);
    if (storedEntries) setEntries(JSON.parse(storedEntries) as ProductionEntry[]);
    const storedAnomalies = localStorage.getItem(ANOMALY_STORAGE_KEY);
    if (storedAnomalies) setAnomalies(JSON.parse(storedAnomalies) as Anomaly[]);
  }, []);

  const filteredOrders = useMemo(() => {
    const base = orders.filter((o) => o.statut === 'En cours' || o.statut === 'Planifié' || o.statut === 'En attente');
    const needle = query.trim().toLowerCase();
    if (!needle) return base;
    return base.filter((o) => [o.idOF, o.produit, o.statut].join(' ').toLowerCase().includes(needle));
  }, [orders, query]);

  const selectedOrder = orders.find((o) => o.idOF === activeOF);
  const totalProduced = entries.reduce((sum, entry) => sum + entry.quantite, 0);
  const totalScrap = entries.reduce((sum, entry) => sum + entry.rebuts, 0);
  const qualityRate = totalProduced + totalScrap > 0 ? Math.round((totalProduced / (totalProduced + totalScrap)) * 100) : 100;

  function flash(message: string) {
    setSuccess(message);
    setTimeout(() => setSuccess(''), 3000);
  }

  function refresh() {
    const storedOrders = localStorage.getItem(OF_STORAGE_KEY);
    setOrders(storedOrders ? JSON.parse(storedOrders) as OrdreFabrication[] : ORDRES_FABRICATION);
    flash('Production actualisee.');
  }

  function saveOrders(next: OrdreFabrication[]) {
    setOrders(next);
    localStorage.setItem(OF_STORAGE_KEY, JSON.stringify(next));
  }

  function validateProduction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedOrder || produced <= 0) return;
    const totalDone = Math.min(selectedOrder.quantite, Math.max(0, Math.round((selectedOrder.avancement / 100) * selectedOrder.quantite) + produced));
    const avancement = Math.min(100, Math.round((totalDone / selectedOrder.quantite) * 100));
    const statut: StatutOF = avancement >= 100 ? 'Terminé' : 'En cours';
    const nextOrders = orders.map((order) => order.idOF === selectedOrder.idOF ? { ...order, avancement, statut } : order);
    const entry: ProductionEntry = {
      id: `PRD-${Date.now()}`,
      ofId: selectedOrder.idOF,
      produit: selectedOrder.produit,
      quantite: produced,
      rebuts: scrap,
      causeRebut: scrapCause,
      date: new Date().toLocaleString('fr-FR'),
    };
    const nextEntries = [entry, ...entries];
    saveOrders(nextOrders);
    setEntries(nextEntries);
    localStorage.setItem(PROD_STORAGE_KEY, JSON.stringify(nextEntries));
    if (scrap > 0) {
      const qualityNcs = JSON.parse(localStorage.getItem(QUALITY_NC_STORAGE_KEY) || '[]');
      localStorage.setItem(QUALITY_NC_STORAGE_KEY, JSON.stringify([
        {
          id: `NC-${Date.now().toString().slice(-4)}`,
          idOF: selectedOrder.idOF,
          produit: selectedOrder.produit,
          date: new Date().toISOString().slice(0, 10),
          cause: scrapCause === '-' ? 'Rebuts production atelier' : scrapCause,
          statut: 'Ouverte',
          actionsCorrectives: `Controle qualite requis: ${scrap} rebut(s) signale(s).`,
        },
        ...qualityNcs,
      ].slice(0, 100)));
      window.dispatchEvent(new Event(QUALITY_EVENT));
    }
    setProduced(0);
    setScrap(0);
    setScrapCause('-');
    flash('Production saisie et OF mis a jour.');
  }

  function startOrder(order: OrdreFabrication) {
    const next = orders.map((item) => item.idOF === order.idOF ? { ...item, statut: 'En cours' as const } : item);
    saveOrders(next);
    setActiveOF(order.idOF);
    flash(`${order.idOF} demarre.`);
  }

  function createAnomaly() {
    if (!machine || !anomalyText.trim()) return;
    const anomaly: Anomaly = {
      id: `AN-${Date.now()}`,
      machine,
      ofId: activeOF,
      description: anomalyText,
      date: new Date().toLocaleString('fr-FR'),
      statut: 'Ouverte',
    };
    const next = [anomaly, ...anomalies];
    setAnomalies(next);
    localStorage.setItem(ANOMALY_STORAGE_KEY, JSON.stringify(next));

    const mainOeuvreAnomalies = JSON.parse(localStorage.getItem(MAIN_OEUVRE_ANOMALY_STORAGE_KEY) || '[]');
    localStorage.setItem(MAIN_OEUVRE_ANOMALY_STORAGE_KEY, JSON.stringify([anomaly, ...mainOeuvreAnomalies].slice(0, 50)));

    const globalAnomalies = JSON.parse(localStorage.getItem(GLOBAL_ANOMALY_STORAGE_KEY) || '[]');
    localStorage.setItem(GLOBAL_ANOMALY_STORAGE_KEY, JSON.stringify([
      {
        id: anomaly.id,
        machine: anomaly.machine,
        type: 'Anomalie atelier',
        date: anomaly.date,
        description: anomaly.description,
        statut: 'Ouvert',
        OT: null,
        of: anomaly.ofId,
      },
      ...globalAnomalies,
    ].slice(0, 100)));

    const qualityNcs = JSON.parse(localStorage.getItem(QUALITY_NC_STORAGE_KEY) || '[]');
    localStorage.setItem(QUALITY_NC_STORAGE_KEY, JSON.stringify([
      {
        id: `NC-${Date.now().toString().slice(-4)}`,
        idOF: anomaly.ofId || activeOF,
        produit: selectedOrder?.produit || anomaly.ofId || activeOF,
        date: new Date().toISOString().slice(0, 10),
        cause: `Anomalie atelier - ${anomaly.machine}`,
        statut: 'Ouverte',
        actionsCorrectives: anomaly.description,
      },
      ...qualityNcs,
    ].slice(0, 100)));

    window.dispatchEvent(new Event(MAIN_OEUVRE_ANOMALY_EVENT));
    window.dispatchEvent(new Event(QUALITY_EVENT));
    setAnomalyText('');
    flash('Anomalie signalee et affichee dans Main d oeuvre.');
  }

  return (
    <AppLayout>
      <Header title="Suivi Production & TRS" subtitle="Interface operateur atelier - temps reel" searchValue={query} onSearch={setQuery} onRefresh={refresh}/>
      <div className="p-6 space-y-6">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <KpiCard title="Pieces produites" value={totalProduced} icon={<PackageCheck size={16}/>} color="#2563eb"/>
          <KpiCard title="Rebuts" value={totalScrap} icon={<AlertTriangle size={16}/>} color="#ef4444"/>
          <KpiCard title="Qualite" value={qualityRate} unit="%" icon={<CheckCircle size={16}/>} color="#10b981"/>
          <KpiCard title="Anomalies ouvertes" value={anomalies.filter((a) => a.statut === 'Ouverte').length} icon={<Activity size={16}/>} color="#f59e0b"/>
        </div>

        <div className="card p-4">
          <SectionHeader title="TRS par Machine - Temps Reel"/>
          <div className="flex flex-wrap items-center gap-8">
            {MACHINES.map((m) => (
              <div key={m.idMachine} className={`flex flex-col items-center ${m.statut !== 'En service' ? 'opacity-55' : ''}`}>
                {m.statut === 'En service' ? <TrsGauge value={m.trs || 0}/> : <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-gray-200"><span className="text-xs font-bold text-gray-400">N/A</span></div>}
                <p className="mt-1 w-20 truncate text-center text-xs font-semibold text-gray-700">{m.nom}</p>
                <StatusBadge status={m.statut}/>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="space-y-4 xl:col-span-2">
            <div className="card p-4">
              <SectionHeader title="OFs atelier - Ma file de travail" action={<Btn variant="secondary" small onClick={() => setScannerOpen(true)}><QrCode size={12}/> Scanner OF</Btn>}/>
              <div className="space-y-3">
                {filteredOrders.map((of) => (
                  <div key={of.idOF} onClick={() => setActiveOF(of.idOF)}
                    className={`cursor-pointer rounded-xl border-2 p-3 transition-all ${activeOF === of.idOF ? 'border-blue-500 bg-blue-50' : 'border-gray-100 bg-gray-50 hover:border-blue-200'}`}>
                    <div className="mb-2 flex items-center justify-between">
                      <div><span className="font-mono font-bold text-blue-700">{of.idOF}</span><span className="ml-2 text-sm text-gray-600">{of.produit}</span></div>
                      <div className="flex items-center gap-2"><span className="text-sm font-bold text-gray-700">{of.quantite} pcs</span><StatusBadge status={of.statut}/></div>
                    </div>
                    <ProgressBar value={of.avancement}/>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-xs text-gray-400">Fin : {of.dateFin}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-blue-600">{of.avancement}% realise</span>
                        {of.statut !== 'En cours' && <Btn variant="primary" small onClick={() => startOrder(of)}><Play size={11}/> Demarrer</Btn>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-4">
              <SectionHeader title="Evolution TRS - Semaine"/>
              <ResponsiveContainer width="100%" height={150}>
                <BarChart data={CHART_TRS} barSize={24}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f4f9"/>
                  <XAxis dataKey="jour" tick={{fontSize:11}}/>
                  <YAxis domain={[60,100]} tick={{fontSize:11}}/>
                  <Tooltip formatter={(v) => [`${v}%`, 'TRS']}/>
                  <Bar dataKey="trs" fill="#3b82f6" radius={[4,4,0,0]}/>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="space-y-4">
            <div className="card p-4">
              <SectionHeader title="Saisir Production"/>
              <form onSubmit={validateProduction} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs text-gray-500">OF actif</label>
                  <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2"><span className="text-sm font-bold text-blue-700">{activeOF || 'Aucun selectionne'}</span></div>
                </div>
                <label className="grid gap-1 text-xs font-semibold text-gray-500">
                  Quantite produite
                  <input type="number" min={0} value={produced} onChange={(e) => setProduced(Number(e.target.value))} placeholder="Quantite produite" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
                </label>
                <label className="grid gap-1 text-xs font-semibold text-gray-500">
                  Rebuts / pieces non conformes
                  <input type="number" min={0} value={scrap} onChange={(e) => setScrap(Number(e.target.value))} placeholder="Rebuts" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
                </label>
                <label className="grid gap-1 text-xs font-semibold text-gray-500">
                  Cause rebut
                  <select value={scrapCause} onChange={(e) => setScrapCause(e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400">
                    <option>-</option>
                    <option>Matiere non conforme</option>
                    <option>Reglage machine</option>
                    <option>Erreur operateur</option>
                    <option>Outil use</option>
                  </select>
                </label>
                <button className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700">
                  <Play size={13}/> Valider
                </button>
              </form>
            </div>

            <div className="card border-red-100 p-4">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-red-700"><AlertTriangle size={14}/> Signaler anomalie</h3>
              <div className="space-y-2">
                <select value={machine} onChange={(e) => setMachine(e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs outline-none">
                  {MACHINES.map((m) => <option key={m.idMachine}>{m.nom}</option>)}
                </select>
                <textarea value={anomalyText} onChange={(e) => setAnomalyText(e.target.value)} placeholder="Description de l'anomalie..." rows={3} className="w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-xs outline-none focus:border-red-300"/>
                <Btn variant="danger" className="w-full justify-center" small onClick={createAnomaly}><AlertTriangle size={12}/> Creer demande OT</Btn>
              </div>
            </div>

            <div className="card p-4">
              <SectionHeader title="Dernieres saisies"/>
              <div className="space-y-2">
                {entries.slice(0, 4).map((entry) => (
                  <div key={entry.id} className="rounded-lg bg-gray-50 p-2 text-xs">
                    <p className="font-bold text-gray-800">{entry.ofId} - {entry.quantite} pcs</p>
                    <p className="text-gray-500">Rebuts: {entry.rebuts} | {entry.date}</p>
                  </div>
                ))}
                {entries.length === 0 && <p className="rounded-lg bg-gray-50 p-3 text-center text-xs text-gray-400">Aucune saisie.</p>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {scannerOpen && (
        <Modal title="Scanner / choisir OF" onClose={() => setScannerOpen(false)}>
          <div className="space-y-2">
            {orders.map((order) => (
              <button key={order.idOF} onClick={() => { setActiveOF(order.idOF); setScannerOpen(false); }} className="w-full rounded-lg border border-blue-100 px-3 py-2 text-left text-sm hover:bg-blue-50">
                <b>{order.idOF}</b> - {order.produit}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </AppLayout>
  );
}
