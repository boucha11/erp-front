'use client';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { KpiCard, StatusBadge, Btn, ProgressBar, SectionHeader } from '@/gpao/components/ui';
import { Package, AlertTriangle, Plus, Download, X } from 'lucide-react';
import { STOCKS } from '@/gpao/lib/data';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { Stock } from '@/gpao/types';
import { getPurchaseRequests, savePurchaseRequests } from '@/gpao/lib/purchaseRequestsStore';
import { nextSkuFromList } from '@/gpao/lib/sku';

const STORAGE_KEY = 'gpao_stocks';
const STOCKS_EVENT = 'gpao_stocks_changed';
type MoveType = 'Entrée stock' | 'Sortie stock' | 'Transfert';

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 px-4"><div className="w-full max-w-lg rounded-lg bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-blue-100 px-5 py-4"><h3 className="text-sm font-bold text-navy-700">{title}</h3><button onClick={onClose} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100"><X size={16}/></button></div><div className="p-5">{children}</div></div></div>;
}

export default function StocksPage() {
  const [stocks, setStocks] = useState<Stock[]>(STOCKS);
  const [query, setQuery] = useState('');
  const [success, setSuccess] = useState('');
  const [modal, setModal] = useState<null | { type: 'add' | 'detail' | 'order'; stock?: Stock }>(null);
  const [article, setArticle] = useState(STOCKS[0]?.idStock || '');
  const [moveType, setMoveType] = useState<MoveType>('Entrée stock');
  const [qty, setQty] = useState(0);
  const [lot, setLot] = useState('');
  const [draft, setDraft] = useState<Stock>({ idStock: '', produit: '', type: 'MP', quantite: 0, emplacement: '', seuilAlerte: 0 });
  const [focusedStockId, setFocusedStockId] = useState('');

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) setStocks(JSON.parse(stored));
    setFocusedStockId(new URLSearchParams(window.location.search).get('focus') || '');
  }, []);

  function persist(next: Stock[], message: string) {
    setStocks(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(STOCKS_EVENT));
    setSuccess(message);
    setTimeout(() => setSuccess(''), 3000);
  }

  const filtered = useMemo(() => {
    const needle = query.toLowerCase().trim();
    if (!needle) return stocks;
    return stocks.filter((s) => [s.idStock, s.produit, s.type, s.emplacement].join(' ').toLowerCase().includes(needle));
  }, [query, stocks]);
  const enAlerte = stocks.filter((s) => s.quantite <= s.seuilAlerte);
  const aSurveiller = stocks.filter((s) => s.quantite > s.seuilAlerte && s.quantite <= s.seuilAlerte * 2);

  useEffect(() => {
    if (!focusedStockId) return;
    const timer = window.setTimeout(() => {
      document.getElementById(`stock-${focusedStockId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [filtered.length, focusedStockId]);

  function refresh() {
    const stored = localStorage.getItem(STORAGE_KEY);
    setStocks(stored ? JSON.parse(stored) : STOCKS);
    setSuccess('Stocks actualises.');
    setTimeout(() => setSuccess(''), 2500);
  }

  function submitMove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!article || qty <= 0) return;
    const next = stocks.map((s) => {
      if (s.idStock !== article) return s;
      const delta = moveType === 'Sortie stock' ? -qty : qty;
      return { ...s, quantite: Math.max(0, s.quantite + delta) };
    });
    persist(next, `Mouvement valide${lot ? ` - lot ${lot}` : ''}.`);
    setQty(0);
    setLot('');
  }

  function addArticle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    persist([draft, ...stocks], 'Article ajoute au stock.');
    setModal(null);
    setDraft({ idStock: '', produit: '', type: 'MP', quantite: 0, emplacement: '', seuilAlerte: 0 });
  }

  function openAddArticle() {
    setDraft({
      idStock: nextSkuFromList('STOCK', stocks.map((stock) => stock.idStock)),
      produit: '',
      type: 'MP',
      quantite: 0,
      emplacement: '',
      seuilAlerte: 0,
    });
    setModal({ type: 'add' });
  }

  function exportCsv() {
    const csv = [['Reference','Produit','Type','Quantite','Seuil','Emplacement'], ...stocks.map((s) => [s.idStock, s.produit, s.type, String(s.quantite), String(s.seuilAlerte), s.emplacement])].map((r) => r.join(';')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'stocks.csv'; a.click(); URL.revokeObjectURL(url);
  }

  function openOrder(stock: Stock) {
    setArticle(stock.idStock);
    setMoveType('Entrée stock');
    setQty(Math.max(stock.seuilAlerte * 2 - stock.quantite, 1));
    setLot(`CMD-${new Date().getFullYear()}-${stock.idStock}`);
    setModal({ type: 'order', stock });
  }

  function confirmOrder() {
    const target = stocks.find((s) => s.idStock === article);
    if (!target || qty <= 0) return;
    const requests = getPurchaseRequests();
    savePurchaseRequests([
      {
        id: nextSkuFromList('REQ', requests.map((request) => request.id)),
        demandeur: 'Gestion des Stocks',
        demandeurEmail: 'stocks@erp.local',
        equipement: target.produit,
        machineCible: target.emplacement,
        quantite: qty,
        coutEstime: 0,
        priorite: target.quantite <= target.seuilAlerte ? 'Critique' : 'Moyenne',
        statut: 'En attente',
        dateDemande: new Date().toISOString().slice(0, 10),
        justification: `Commande automatique depuis stock sous seuil. Stock actuel: ${target.quantite}, seuil: ${target.seuilAlerte}. Reference: ${lot || 'N/A'}.`,
      },
      ...requests,
    ]);
    setSuccess(`Demande d'achat envoyee a l'administrateur pour ${target.produit}.`);
    setTimeout(() => setSuccess(''), 3000);
    setModal(null);
    setQty(0);
  }

  return (
    <AppLayout>
      <Header title="Gestion des Stocks" subtitle="MP / WIP / Produits Finis - temps reel" searchValue={query} onSearch={setQuery} onRefresh={refresh}/>
      <div className="p-6 space-y-6">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <KpiCard title="Articles en stock" value={stocks.length} icon={<Package size={16}/>} color="#2563eb"/>
          <KpiCard title="Stocks en alerte" value={enAlerte.length} icon={<AlertTriangle size={16}/>} color="#ef4444" subtitle="Sous seuil minimal"/>
          <KpiCard title="Matieres premieres" value={stocks.filter((s) => s.type==='MP').length} icon={<Package size={16}/>} color="#7c3aed"/>
          <KpiCard title="Produits finis" value={stocks.filter((s) => s.type==='PF').length} icon={<Package size={16}/>} color="#10b981"/>
        </div>

        {enAlerte.length > 0 && <div className="rounded-xl border border-red-200 bg-red-50 p-4"><h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-red-700"><AlertTriangle size={14}/> Stocks sous seuil</h3><div className="grid gap-3 md:grid-cols-3">{enAlerte.map((s) => <div key={s.idStock} className="rounded-lg border border-red-100 bg-white p-3"><p className="text-sm font-bold">{s.produit}</p><p className="text-xs text-gray-400">{s.emplacement}</p><div className="mt-2 flex items-center justify-between"><span className="text-lg font-bold text-red-600">{s.quantite}</span><span className="text-xs text-gray-400">seuil {s.seuilAlerte}</span></div><ProgressBar value={s.quantite} max={s.seuilAlerte * 2} color="#ef4444"/><Btn variant="danger" small className="mt-2 w-full justify-center" onClick={() => openOrder(s)}>Commander</Btn></div>)}</div></div>}

        {enAlerte.length === 0 && aSurveiller.length > 0 && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4"><h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-700"><AlertTriangle size={14}/> Stocks proches du seuil</h3><div className="grid gap-3 md:grid-cols-3">{aSurveiller.map((s) => <div key={s.idStock} className="rounded-lg border border-amber-100 bg-white p-3"><p className="text-sm font-bold">{s.produit}</p><p className="text-xs text-gray-400">{s.emplacement}</p><div className="mt-2 flex items-center justify-between"><span className="text-lg font-bold text-amber-600">{s.quantite}</span><span className="text-xs text-gray-400">seuil {s.seuilAlerte}</span></div><ProgressBar value={s.quantite} max={s.seuilAlerte * 2} color="#f59e0b"/><Btn variant="secondary" small className="mt-2 w-full justify-center" onClick={() => openOrder(s)}>Commander</Btn></div>)}</div></div>}

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="card p-4 xl:col-span-2"><SectionHeader title="Niveaux de stocks par article"/><ResponsiveContainer width="100%" height={240}><BarChart data={filtered} barSize={22}><CartesianGrid strokeDasharray="3 3" stroke="#f0f4f9"/><XAxis dataKey="produit" tick={{fontSize:9}} interval={0} angle={-20} textAnchor="end" height={55}/><YAxis tick={{fontSize:11}}/><Tooltip/><Bar dataKey="quantite" name="Quantite" fill="#3b82f6" radius={[4,4,0,0]}/><Bar dataKey="seuilAlerte" name="Seuil alerte" fill="#fca5a5" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div>
          <div className="card p-4"><SectionHeader title="Mouvement rapide"/><form onSubmit={submitMove} className="space-y-3"><select value={article} onChange={(e) => setArticle(e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm">{stocks.map((s) => <option key={s.idStock} value={s.idStock}>{s.produit}</option>)}</select><select value={moveType} onChange={(e) => setMoveType(e.target.value as MoveType)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"><option>Entrée stock</option><option>Sortie stock</option><option>Transfert</option></select><input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} placeholder="Quantite" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"/><input value={lot} onChange={(e) => setLot(e.target.value)} placeholder="LOT-2026-XXXX" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"/><Btn variant="primary" className="w-full justify-center"><Plus size={13}/> Valider mouvement</Btn></form></div>
        </div>

        <div className="card p-4"><SectionHeader title="Inventaire complet" action={<div className="flex gap-2"><Btn variant="secondary" small onClick={exportCsv}><Download size={12}/> Exporter</Btn><Btn variant="primary" small onClick={openAddArticle}><Plus size={12}/> Ajouter article</Btn></div>}/><div className="overflow-x-auto rounded-xl border border-blue-100"><table className="data-table"><thead><tr><th>Reference</th><th>Produit</th><th>Type</th><th>Quantite</th><th>Seuil</th><th>Emplacement</th><th>Etat</th><th>Actions</th></tr></thead><tbody>{filtered.map((s) => <tr key={s.idStock} id={`stock-${s.idStock}`} className={focusedStockId === s.idStock ? 'bg-red-50 ring-2 ring-red-300' : ''}><td><span className="font-mono text-xs text-blue-700">{s.idStock}</span></td><td><span className="font-medium">{s.produit}</span></td><td><StatusBadge status={s.type}/></td><td><span className={`font-bold ${s.quantite <= s.seuilAlerte ? 'text-red-600' : 'text-green-600'}`}>{s.quantite}</span></td><td>{s.seuilAlerte}</td><td><span className="text-xs text-gray-500">{s.emplacement}</span></td><td>{s.quantite <= s.seuilAlerte ? <span className="text-xs font-semibold text-red-600">Alerte</span> : <span className="text-xs font-semibold text-green-600">OK</span>}</td><td><div className="flex gap-1"><Btn variant="secondary" small onClick={() => setModal({ type: 'detail', stock: s })}>Detail</Btn><Btn variant="primary" small onClick={() => setArticle(s.idStock)}>Mouvement</Btn></div></td></tr>)}</tbody></table></div></div>
      </div>
      {modal?.type === 'add' && <Modal title="Ajouter article" onClose={() => setModal(null)}><form onSubmit={addArticle} className="grid grid-cols-2 gap-3"><input required readOnly placeholder="Reference automatique" value={draft.idStock} className="rounded-lg border bg-gray-50 px-3 py-2 text-sm font-bold text-gray-700"/><input required placeholder="Produit" value={draft.produit} onChange={(e) => setDraft({ ...draft, produit: e.target.value })} className="rounded-lg border px-3 py-2 text-sm"/><select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as Stock['type'] })} className="rounded-lg border px-3 py-2 text-sm"><option>MP</option><option>WIP</option><option>PF</option></select><input type="number" min={0} value={draft.quantite} onChange={(e) => setDraft({ ...draft, quantite: Number(e.target.value) })} className="rounded-lg border px-3 py-2 text-sm"/><input type="number" min={0} value={draft.seuilAlerte} onChange={(e) => setDraft({ ...draft, seuilAlerte: Number(e.target.value) })} className="rounded-lg border px-3 py-2 text-sm"/><input placeholder="Emplacement" value={draft.emplacement} onChange={(e) => setDraft({ ...draft, emplacement: e.target.value })} className="rounded-lg border px-3 py-2 text-sm"/><button className="col-span-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white">Ajouter</button></form></Modal>}
      {modal?.type === 'detail' && modal.stock && <Modal title={modal.stock.produit} onClose={() => setModal(null)}><div className="grid gap-2 text-sm"><p><b>Reference:</b> {modal.stock.idStock}</p><p><b>Type:</b> {modal.stock.type}</p><p><b>Quantite:</b> {modal.stock.quantite}</p><p><b>Seuil:</b> {modal.stock.seuilAlerte}</p><p><b>Emplacement:</b> {modal.stock.emplacement}</p></div></Modal>}
      {modal?.type === 'order' && modal.stock && <Modal title={`Commander ${modal.stock.produit}`} onClose={() => setModal(null)}><div className="grid gap-3 text-sm"><p>Stock actuel: <b>{modal.stock.quantite}</b> | seuil: <b>{modal.stock.seuilAlerte}</b></p><label className="text-xs text-gray-500">Quantite a commander / recevoir</label><input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="rounded-lg border px-3 py-2 text-sm"/><label className="text-xs text-gray-500">Reference commande</label><input value={lot} onChange={(e) => setLot(e.target.value)} className="rounded-lg border px-3 py-2 text-sm"/><button onClick={confirmOrder} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white">Confirmer commande</button></div></Modal>}
    </AppLayout>
  );
}
