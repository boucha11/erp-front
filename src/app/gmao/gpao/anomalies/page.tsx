'use client';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { KpiCard, StatusBadge, Btn, SectionHeader } from '@/gpao/components/ui';
import { AlertTriangle, Plus, Camera, Clock, X, Wrench } from 'lucide-react';
import { MACHINES } from '@/gpao/lib/data';
import { FormEvent, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'gpao_anomalies';
type AnomalyStatus = 'Urgent' | 'En cours' | 'Ouvert' | 'Clôturé';
type Anomaly = { id: string; machine: string; type: string; date: string; description: string; statut: AnomalyStatus; OT: string | null; of?: string; photo?: string };

const INITIAL: Anomaly[] = [
  { id: 'AN-001', machine: 'Presse P300', type: 'Panne', date: '2024-04-10 09:15', description: 'Bruit anormal cote vilebrequin', statut: 'Urgent', OT: 'OT-2034' },
  { id: 'AN-002', machine: 'Banc Test BT-01', type: 'Maintenance', date: '2024-04-11 14:30', description: 'Calibration capteur pression', statut: 'En cours', OT: 'OT-2035' },
  { id: 'AN-003', machine: 'Tour CNC-01', type: 'Anomalie', date: '2024-04-12 08:00', description: 'Vibrations excessives broche', statut: 'Ouvert', OT: null },
];

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 px-4"><div className="w-full max-w-lg rounded-lg bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-blue-100 px-5 py-4"><h3 className="text-sm font-bold text-navy-700">{title}</h3><button onClick={onClose} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100"><X size={16}/></button></div><div className="p-5">{children}</div></div></div>;
}

export default function AnomaliesPage() {
  const [anomalies, setAnomalies] = useState<Anomaly[]>(INITIAL);
  const [query, setQuery] = useState('');
  const [success, setSuccess] = useState('');
  const [selected, setSelected] = useState<Anomaly | null>(null);
  const [form, setForm] = useState({ machine: '', type: 'Panne machine', criticite: 'Urgent' as AnomalyStatus, description: '', of: '', photo: '' });

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) setAnomalies(JSON.parse(stored));
    setForm((f) => ({ ...f, machine: MACHINES[0]?.nom || '' }));
  }, []);

  function persist(next: Anomaly[], message: string) {
    setAnomalies(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSuccess(message);
    setTimeout(() => setSuccess(''), 3000);
  }

  const filtered = useMemo(() => {
    const needle = query.toLowerCase().trim();
    if (!needle) return anomalies;
    return anomalies.filter((a) => [a.id, a.machine, a.type, a.description, a.statut, a.OT].join(' ').toLowerCase().includes(needle));
  }, [anomalies, query]);

  function refresh() {
    setAnomalies(JSON.parse(localStorage.getItem(STORAGE_KEY) || JSON.stringify(INITIAL)));
    setSuccess('Anomalies actualisees.');
    setTimeout(() => setSuccess(''), 2500);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.description.trim()) return;
    const item: Anomaly = { id: `AN-${Date.now().toString().slice(-4)}`, machine: form.machine, type: form.type, date: new Date().toLocaleString('fr-FR'), description: form.description, statut: form.criticite, OT: form.criticite === 'Urgent' ? `OT-${Date.now().toString().slice(-4)}` : null, of: form.of, photo: form.photo };
    persist([item, ...anomalies], item.OT ? 'Anomalie creee avec OT urgence.' : 'Anomalie creee.');
    setForm({ machine: MACHINES[0]?.nom || '', type: 'Panne machine', criticite: 'Urgent', description: '', of: '', photo: '' });
  }

  function createOt(item: Anomaly) {
    persist(anomalies.map((a) => a.id === item.id ? { ...a, OT: `OT-${Date.now().toString().slice(-4)}`, statut: 'En cours' } : a), 'OT cree pour anomalie.');
  }

  function setStatus(item: Anomaly, statut: AnomalyStatus) {
    persist(anomalies.map((a) => a.id === item.id ? { ...a, statut } : a), `Statut mis a jour: ${statut}`);
  }

  return (
    <AppLayout>
      <Header title="Anomalies & Pannes" subtitle="Signalement - Operateur Atelier" searchValue={query} onSearch={setQuery} onRefresh={refresh}/>
      <div className="p-6 space-y-6">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4"><KpiCard title="Anomalies ouvertes" value={anomalies.filter((a)=>a.statut==='Ouvert').length} icon={<AlertTriangle size={16}/>} color="#ef4444"/><KpiCard title="OTs urgents" value={anomalies.filter((a)=>a.statut==='Urgent').length} icon={<AlertTriangle size={16}/>} color="#f59e0b"/><KpiCard title="En cours traitement" value={anomalies.filter((a)=>a.statut==='En cours').length} icon={<Clock size={16}/>} color="#3b82f6"/><KpiCard title="Machines indispo" value={MACHINES.filter((m)=>m.statut!=='En service').length} icon={<Wrench size={16}/>} color="#7c3aed"/></div>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div className="card p-4"><SectionHeader title="Signaler une anomalie / panne"/><form onSubmit={submit} className="space-y-3"><select value={form.machine} onChange={(e)=>setForm({...form,machine:e.target.value})} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm">{MACHINES.map((m)=><option key={m.idMachine}>{m.nom} - {m.centreCharge}</option>)}</select><select value={form.type} onChange={(e)=>setForm({...form,type:e.target.value})} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"><option>Panne machine</option><option>Bruit anormal</option><option>Vibrations excessives</option><option>Fuite hydraulique</option><option>Surchauffe</option><option>Erreur programme</option><option>Autre</option></select><div className="grid grid-cols-3 gap-2">{(['Ouvert','En cours','Urgent'] as AnomalyStatus[]).map((n)=><button type="button" key={n} onClick={()=>setForm({...form,criticite:n})} className={`rounded-lg border py-2 text-xs font-semibold ${form.criticite===n?'border-blue-500 bg-blue-50 text-blue-700':'border-gray-200 text-gray-600'}`}>{n}</button>)}</div><textarea required value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})} rows={3} placeholder="Decrivez l'anomalie observee..." className="w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm"/><input value={form.of} onChange={(e)=>setForm({...form,of:e.target.value})} placeholder="OF concerne optionnel" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"/><input value={form.photo} onChange={(e)=>setForm({...form,photo:e.target.value})} placeholder="Lien photo optionnel" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"/><div className="flex gap-2"><Btn variant="secondary" className="flex-1 justify-center"><Camera size={13}/> Photo</Btn><Btn variant="danger" className="flex-1 justify-center"><AlertTriangle size={13}/> Creer OT d'urgence</Btn></div></form></div>
          <div className="space-y-3"><SectionHeader title="Historique anomalies - Ma zone"/>{filtered.map((a)=><div key={a.id} className={`card border-l-4 p-4 ${a.statut==='Urgent'?'border-l-red-500':a.statut==='En cours'?'border-l-amber-500':a.statut==='Clôturé'?'border-l-green-500':'border-l-blue-400'}`}><div className="mb-2 flex items-start justify-between"><div><p className="flex items-center gap-2 text-sm font-bold text-gray-800">{a.id} - {a.machine}<StatusBadge status={a.statut}/></p><p className="text-xs text-gray-400">{a.date} - {a.type}</p></div>{a.OT && <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-xs text-blue-700">{a.OT}</span>}</div><p className="text-xs text-gray-600">{a.description}</p><div className="mt-3 flex flex-wrap gap-2"><Btn variant="secondary" small onClick={()=>setSelected(a)}>Detail</Btn>{!a.OT && <Btn variant="danger" small onClick={()=>createOt(a)}><Plus size={11}/> Creer OT</Btn>}<Btn variant="primary" small onClick={()=>setStatus(a, 'En cours')}>En cours</Btn><Btn variant="secondary" small onClick={()=>setStatus(a, 'Clôturé')}>Cloturer</Btn></div></div>)}</div>
        </div>
        <div className="card p-4"><SectionHeader title="Etat machines - Vue rapide"/><div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{MACHINES.map((m)=><div key={m.idMachine} className={`rounded-xl border-2 p-3 text-center ${m.statut==='En service'?'border-green-200 bg-green-50':m.statut==='En panne'?'border-red-200 bg-red-50':'border-amber-200 bg-amber-50'}`}><div className={`mx-auto mb-2 h-3 w-3 rounded-full ${m.statut==='En service'?'bg-green-500':m.statut==='En panne'?'bg-red-500':'bg-amber-500'}`}/><p className="truncate text-xs font-semibold text-gray-700">{m.nom}</p><p className={`mt-0.5 text-xs font-medium ${m.statut==='En service'?'text-green-600':m.statut==='En panne'?'text-red-600':'text-amber-600'}`}>{m.statut==='En service'?`TRS ${m.trs}%`:m.statut}</p></div>)}</div></div>
      </div>
      {selected && <Modal title={selected.id} onClose={()=>setSelected(null)}><div className="grid gap-2 text-sm"><p><b>Machine:</b> {selected.machine}</p><p><b>Type:</b> {selected.type}</p><p><b>Date:</b> {selected.date}</p><p><b>Description:</b> {selected.description}</p><p><b>OT:</b> {selected.OT || '-'}</p><p><b>OF:</b> {selected.of || '-'}</p></div></Modal>}
    </AppLayout>
  );
}
