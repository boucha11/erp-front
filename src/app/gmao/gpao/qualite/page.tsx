'use client';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { KpiCard, StatusBadge, Btn, SectionHeader, DataTable } from '@/gpao/components/ui';
import { ShieldCheck, Plus, AlertTriangle, CheckCircle, XCircle, FileSearch, X } from 'lucide-react';
import { CONTROLES, NON_CONFORMITES, ORDRES_FABRICATION } from '@/gpao/lib/data';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import type { ControleQualite, NonConformite } from '@/gpao/types';

const QC_KEY = 'gpao_quality_controls';
const NC_KEY = 'gpao_quality_nc';
const QUALITY_EVENT = 'gpao_quality_nc_changed';

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 px-4"><div className="w-full max-w-lg rounded-lg bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-blue-100 px-5 py-4"><h3 className="text-sm font-bold text-navy-700">{title}</h3><button onClick={onClose} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100"><X size={16}/></button></div><div className="p-5">{children}</div></div></div>;
}

export default function QualitePage() {
  const [tab, setTab] = useState<'controles' | 'nc' | 'tracabilite'>('controles');
  const [query, setQuery] = useState('');
  const [controls, setControls] = useState<ControleQualite[]>(CONTROLES);
  const [ncs, setNcs] = useState<NonConformite[]>(NON_CONFORMITES);
  const [success, setSuccess] = useState('');
  const [modal, setModal] = useState<null | 'control' | 'nc' | 'controlDetail' | 'traceDetail'>(null);
  const [selectedControl, setSelectedControl] = useState<ControleQualite | null>(null);
  const [selectedTrace, setSelectedTrace] = useState<typeof ORDRES_FABRICATION[number] | null>(null);
  const [controlDraft, setControlDraft] = useState<ControleQualite>({ idControle: '', idOF: ORDRES_FABRICATION[0]?.idOF || '', dateControle: new Date().toISOString().slice(0, 10), resultat: 'Conforme', observations: '' });
  const [ncDraft, setNcDraft] = useState<NonConformite>({ id: '', idOF: ORDRES_FABRICATION[0]?.idOF || '', produit: ORDRES_FABRICATION[0]?.produit || '', date: new Date().toISOString().slice(0, 10), cause: '', statut: 'Ouverte', actionsCorrectives: '' });

  useEffect(() => {
    const load = () => {
      const qc = localStorage.getItem(QC_KEY); if (qc) setControls(JSON.parse(qc));
      const nc = localStorage.getItem(NC_KEY); if (nc) setNcs(JSON.parse(nc));
    };
    load();
    window.addEventListener(QUALITY_EVENT, load);
    window.addEventListener('storage', load);
    return () => {
      window.removeEventListener(QUALITY_EVENT, load);
      window.removeEventListener('storage', load);
    };
  }, []);

  function flash(message: string) { setSuccess(message); setTimeout(() => setSuccess(''), 3000); }
  function saveControls(next: ControleQualite[], message: string) { setControls(next); localStorage.setItem(QC_KEY, JSON.stringify(next)); flash(message); }
  function saveNcs(next: NonConformite[], message: string) { setNcs(next); localStorage.setItem(NC_KEY, JSON.stringify(next)); flash(message); }
  function refresh() { setControls(JSON.parse(localStorage.getItem(QC_KEY) || JSON.stringify(CONTROLES))); setNcs(JSON.parse(localStorage.getItem(NC_KEY) || JSON.stringify(NON_CONFORMITES))); flash('Qualite actualisee.'); }

  const searchedControls = useMemo(() => controls.filter((c) => [c.idControle, c.idOF, c.resultat, c.observations].join(' ').toLowerCase().includes(query.toLowerCase())), [controls, query]);
  const searchedNcs = useMemo(() => ncs.filter((n) => [n.id, n.idOF, n.produit, n.cause, n.statut].join(' ').toLowerCase().includes(query.toLowerCase())), [ncs, query]);
  const conformes = controls.filter((c) => c.resultat === 'Conforme').length;
  const nonConformes = controls.filter((c) => c.resultat === 'Non-conforme').length;
  const pieData = [{ name: 'Conforme', value: conformes, color: '#10b981' }, { name: 'Non-conforme', value: nonConformes, color: '#ef4444' }];
  const paretoData = Object.entries(ncs.reduce<Record<string, number>>((acc, nc) => ({ ...acc, [nc.cause]: (acc[nc.cause] || 0) + 1 }), {})).map(([cause, count]) => ({ cause, count }));

  function submitControl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = [{ ...controlDraft, idControle: controlDraft.idControle || `CQ-${Date.now().toString().slice(-4)}` }, ...controls];
    saveControls(next, 'Controle qualite ajoute.');
    setModal(null);
  }
  function submitNc(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = [{ ...ncDraft, id: ncDraft.id || `NC-${Date.now().toString().slice(-4)}` }, ...ncs];
    saveNcs(next, 'Non-conformite declaree.');
    setModal(null);
  }
  function createNcFromControl(c: ControleQualite) {
    const of = ORDRES_FABRICATION.find((o) => o.idOF === c.idOF);
    setNcDraft({ id: `NC-${Date.now().toString().slice(-4)}`, idOF: c.idOF, produit: of?.produit || c.idOF, date: new Date().toISOString().slice(0, 10), cause: c.observations || 'Controle non conforme', statut: 'Ouverte', actionsCorrectives: '' });
    setModal('nc');
  }
  function closeNc(id: string) { saveNcs(ncs.map((n) => n.id === id ? { ...n, statut: 'Clôturée' } : n), 'NC cloturee.'); }

  return (
    <AppLayout>
      <Header title="Controle Qualite" subtitle="Responsable Qualite - Plans de controle & non-conformites" searchValue={query} onSearch={setQuery} onRefresh={refresh}/>
      <div className="p-6 space-y-6">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4"><KpiCard title="Taux conformite" value={controls.length ? Math.round((conformes/controls.length)*100) : 100} unit="%" icon={<CheckCircle size={16}/>} color="#10b981"/><KpiCard title="Non-conformites" value={ncs.filter((n) => n.statut !== 'Clôturée').length} icon={<XCircle size={16}/>} color="#ef4444"/><KpiCard title="Controles realises" value={controls.length} icon={<ShieldCheck size={16}/>} color="#2563eb"/><KpiCard title="NC cloturees" value={ncs.filter((n) => n.statut === 'Clôturée').length} icon={<CheckCircle size={16}/>} color="#7c3aed"/></div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3"><div className="card p-4"><SectionHeader title="Resultats Controles"/><ResponsiveContainer width="100%" height={180}><PieChart><Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" paddingAngle={4}>{pieData.map((e) => <Cell key={e.name} fill={e.color}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div><div className="card p-4 lg:col-span-2"><SectionHeader title="Pareto causes NC"/><ResponsiveContainer width="100%" height={180}><BarChart data={paretoData} layout="vertical" barSize={16}><CartesianGrid strokeDasharray="3 3" stroke="#f0f4f9"/><XAxis type="number" tick={{fontSize:11}}/><YAxis dataKey="cause" type="category" tick={{fontSize:10}} width={140}/><Tooltip/><Bar dataKey="count" fill="#ef4444" radius={[0,4,4,0]}/></BarChart></ResponsiveContainer></div></div>
        <div className="flex w-fit gap-1 rounded-lg bg-gray-100 p-1">{(['controles','nc','tracabilite'] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`rounded-md px-4 py-1.5 text-xs font-medium ${tab===t?'bg-white text-blue-700 shadow-sm':'text-gray-500'}`}>{t === 'controles' ? 'Controles QC' : t === 'nc' ? 'Non-Conformites' : 'Tracabilite'}</button>)}</div>
        {tab === 'controles' && <div className="space-y-3"><div className="flex justify-end"><Btn variant="primary" small onClick={() => setModal('control')}><Plus size={12}/> Nouveau controle</Btn></div><DataTable columns={[{ key:'idControle', label:'N Controle', render:(r)=><span className="font-mono font-bold text-blue-700">{r.idControle}</span> },{ key:'idOF', label:'OF lie' },{ key:'dateControle', label:'Date' },{ key:'resultat', label:'Resultat', render:(r)=><StatusBadge status={r.resultat}/> },{ key:'observations', label:'Observations', render:(r)=><span className="text-xs text-gray-500">{r.observations}</span> },{ key:'actions', label:'Actions', render:(r)=><div className="flex gap-1"><Btn variant="secondary" small onClick={() => { setSelectedControl(r); setModal('controlDetail'); }}><FileSearch size={12}/> Detail</Btn>{r.resultat === 'Non-conforme' && <Btn variant="danger" small onClick={() => createNcFromControl(r)}><AlertTriangle size={12}/> Creer NC</Btn>}</div> }]} data={searchedControls}/></div>}
        {tab === 'nc' && <div className="space-y-3"><div className="flex justify-end"><Btn variant="primary" small onClick={() => setModal('nc')}><Plus size={12}/> Declarer NC</Btn></div><DataTable columns={[{ key:'id', label:'N NC', render:(r)=><span className="font-mono font-bold text-red-600">{r.id}</span> },{ key:'produit', label:'Produit' },{ key:'idOF', label:'OF' },{ key:'cause', label:'Cause' },{ key:'statut', label:'Statut', render:(r)=><StatusBadge status={r.statut}/> },{ key:'actionsCorrectives', label:'Actions correctives', render:(r)=><span className="text-xs text-gray-500">{r.actionsCorrectives || '-'}</span> },{ key:'close', label:'Action', render:(r)=>r.statut !== 'Clôturée' ? <Btn variant="primary" small onClick={() => closeNc(r.id)}>Cloturer</Btn> : <span className="text-xs text-green-600">OK</span> }]} data={searchedNcs}/></div>}
        {tab === 'tracabilite' && <div className="card p-6"><SectionHeader title="Tracabilite Lot / Serie par OF"/><div className="space-y-3">{ORDRES_FABRICATION.slice(0,4).map((of) => <div key={of.idOF} className="flex items-center justify-between rounded-xl border border-gray-100 bg-gray-50 p-3"><div><p className="font-mono text-sm font-bold text-blue-700">{of.idOF}</p><p className="text-xs text-gray-500">{of.produit} - {of.quantite} pcs - Debut: {of.dateDebut}</p></div><div className="flex items-center gap-3"><StatusBadge status={of.statut}/><Btn variant="secondary" small onClick={() => { setSelectedTrace(of); setModal('traceDetail'); }}><FileSearch size={12}/> Tracabilite</Btn></div></div>)}</div></div>}
      </div>
      {modal === 'control' && <Modal title="Nouveau controle qualite" onClose={() => setModal(null)}><form onSubmit={submitControl} className="grid gap-3"><input placeholder="N controle" value={controlDraft.idControle} onChange={(e)=>setControlDraft({...controlDraft,idControle:e.target.value})} className="rounded-lg border px-3 py-2 text-sm"/><select value={controlDraft.idOF} onChange={(e)=>setControlDraft({...controlDraft,idOF:e.target.value})} className="rounded-lg border px-3 py-2 text-sm">{ORDRES_FABRICATION.map((o)=><option key={o.idOF}>{o.idOF}</option>)}</select><select value={controlDraft.resultat} onChange={(e)=>setControlDraft({...controlDraft,resultat:e.target.value as ControleQualite['resultat']})} className="rounded-lg border px-3 py-2 text-sm"><option>Conforme</option><option>Non-conforme</option><option>En attente</option></select><textarea placeholder="Observations" value={controlDraft.observations} onChange={(e)=>setControlDraft({...controlDraft,observations:e.target.value})} className="rounded-lg border px-3 py-2 text-sm"/><button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white">Enregistrer</button></form></Modal>}
      {modal === 'nc' && <Modal title="Declarer non-conformite" onClose={() => setModal(null)}><form onSubmit={submitNc} className="grid gap-3"><input placeholder="N NC" value={ncDraft.id} onChange={(e)=>setNcDraft({...ncDraft,id:e.target.value})} className="rounded-lg border px-3 py-2 text-sm"/><input placeholder="Produit" value={ncDraft.produit} onChange={(e)=>setNcDraft({...ncDraft,produit:e.target.value})} className="rounded-lg border px-3 py-2 text-sm"/><input placeholder="Cause" value={ncDraft.cause} onChange={(e)=>setNcDraft({...ncDraft,cause:e.target.value})} className="rounded-lg border px-3 py-2 text-sm"/><textarea placeholder="Actions correctives" value={ncDraft.actionsCorrectives} onChange={(e)=>setNcDraft({...ncDraft,actionsCorrectives:e.target.value})} className="rounded-lg border px-3 py-2 text-sm"/><button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white">Enregistrer</button></form></Modal>}
      {modal === 'controlDetail' && selectedControl && <Modal title={`Detail controle ${selectedControl.idControle}`} onClose={() => setModal(null)}><div className="grid gap-3 text-sm"><p><b>OF lie:</b> {selectedControl.idOF}</p><p><b>Date controle:</b> {selectedControl.dateControle}</p><p><b>Resultat:</b> {selectedControl.resultat}</p><p><b>Observations:</b> {selectedControl.observations || '-'}</p><div className="rounded-lg bg-blue-50 p-3 text-xs text-blue-700">Plan de controle: dimensions critiques, aspect visuel, conformite matiere et validation finale.</div></div></Modal>}
      {modal === 'traceDetail' && selectedTrace && <Modal title={`Tracabilite ${selectedTrace.idOF}`} onClose={() => setModal(null)}><div className="grid gap-3 text-sm"><p><b>Produit:</b> {selectedTrace.produit}</p><p><b>Quantite:</b> {selectedTrace.quantite} pcs</p><p><b>Lot fabrication:</b> LOT-{selectedTrace.idOF.replace('OF-', '')}</p><p><b>Serie:</b> SER-{selectedTrace.dateDebut.replaceAll('-', '')}</p><p><b>Periode:</b> {selectedTrace.dateDebut} - {selectedTrace.dateFin}</p><p><b>Statut:</b> {selectedTrace.statut}</p><div className="rounded-lg bg-green-50 p-3 text-xs text-green-700">Traçabilite complete disponible: matieres, controles, operateur, machine et historique OF.</div></div></Modal>}
    </AppLayout>
  );
}
