'use client';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { Btn, SectionHeader } from '@/gpao/components/ui';
import { Plus, GitBranch, Download, ChevronRight, Package, X, Trash2, Box, Cog, Layers } from 'lucide-react';
import { NOMENCLATURES, STOCKS } from '@/gpao/lib/data';
import { nextSkuFromList } from '@/gpao/lib/sku';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { LigneBOM, Nomenclature, Stock } from '@/gpao/types';

const STORAGE_KEY = 'gpao_nomenclatures';
const STOCK_STORAGE_KEY = 'gpao_stocks';
const UNIT_OPTIONS = ['pcs', 'kg', 'piece', 'L', 'm'];
const ASSEMBLY_COUNT_OPTIONS = [2, 3, 4, 5, 6, 7, 8];

type AssemblyDraftItem = {
  stockId: string;
  name: string;
  unit: string;
  quantity: number;
};

type ModalState =
  | { type: 'bom'; mode: 'add' | 'edit' }
  | { type: 'component' }
  | null;

const emptyBom: Nomenclature = {
  idBOM: '',
  produit: '',
  version: 'v1.0',
  dateCreation: new Date().toISOString().slice(0, 10),
  coutStandard: 0,
  lignes: [],
};

const emptyLine: LigneBOM = {
  idLigne: '',
  matiere: { idMP: '', nom: '', unite: 'pcs', stockDisponible: 0 },
  quantite: 1,
};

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

function nextVersion(version: string) {
  const match = version.match(/v(\d+)\.(\d+)/i);
  if (!match) return 'v1.1';
  return `v${match[1]}.${Number(match[2]) + 1}`;
}

export default function NomenclaturesPage() {
  const [boms, setBoms] = useState<Nomenclature[]>(NOMENCLATURES);
  const [stocks, setStocks] = useState<Stock[]>(STOCKS);
  const [selectedId, setSelectedId] = useState('');
  const [modal, setModal] = useState<ModalState>(null);
  const [draftBom, setDraftBom] = useState<Nomenclature>(emptyBom);
  const [draftLine, setDraftLine] = useState<LigneBOM>(emptyLine);
  const [draftLineKind, setDraftLineKind] = useState<'component' | 'assembly'>('component');
  const [assemblyItems, setAssemblyItems] = useState<AssemblyDraftItem[]>([]);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const selected = useMemo(() => boms.find((bom) => bom.idBOM === selectedId) || null, [boms, selectedId]);

  function makeAssemblyItems(count: number) {
    const firstStock = stocks[0];
    return Array.from({ length: Math.max(2, count) }, () => ({
      stockId: firstStock?.idStock || '',
      name: firstStock?.produit || '',
      unit: 'pcs',
      quantity: 1,
    }));
  }

  useEffect(() => {
    const storedStocks = localStorage.getItem(STOCK_STORAGE_KEY);
    if (storedStocks) {
      try {
        setStocks(JSON.parse(storedStocks) as Stock[]);
      } catch {
        localStorage.removeItem(STOCK_STORAGE_KEY);
      }
    }

    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as Nomenclature[];
        setBoms(parsed);
        setSelectedId(parsed[0]?.idBOM || '');
        return;
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
    setSelectedId(NOMENCLATURES[0]?.idBOM || '');
  }, []);

  function persist(nextBoms: Nomenclature[], message: string, nextSelectedId = selectedId) {
    setBoms(nextBoms);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextBoms));
    setSelectedId(nextSelectedId);
    setSuccess(message);
    setError('');
    setTimeout(() => setSuccess(''), 3000);
  }

  function openAddBom() {
    setDraftBom({ ...emptyBom, idBOM: nextSkuFromList('BOM', boms.map((bom) => bom.idBOM)), dateCreation: new Date().toISOString().slice(0, 10), coutStandard: 0 });
    setModal({ type: 'bom', mode: 'add' });
  }

  function openEditBom() {
    if (!selected) return;
    setDraftBom({ ...selected, dateCreation: new Date().toISOString().slice(0, 10) });
    setModal({ type: 'bom', mode: 'edit' });
  }

  function submitBom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (boms.some((bom) => bom.idBOM === draftBom.idBOM && bom.idBOM !== selected?.idBOM)) {
      setError('Ce code BOM existe deja.');
      return;
    }
    if (modal?.type === 'bom' && modal.mode === 'edit') {
      persist(boms.map((bom) => bom.idBOM === selected?.idBOM ? { ...draftBom, dateCreation: new Date().toISOString().slice(0, 10), coutStandard: bom.coutStandard, lignes: selected.lignes } : bom), 'BOM modifiee avec succes.', draftBom.idBOM);
    } else {
      persist([...boms, { ...draftBom, dateCreation: new Date().toISOString().slice(0, 10), coutStandard: 0 }], 'Nouvelle BOM ajoutee avec succes.', draftBom.idBOM);
    }
    setModal(null);
  }

  function createNewVersion() {
    if (!selected) return;
    const versioned = {
      ...selected,
      idBOM: `${selected.idBOM}-${nextVersion(selected.version).replace('.', '')}`,
      version: nextVersion(selected.version),
      dateCreation: new Date().toISOString().slice(0, 10),
    };
    persist([...boms, versioned], 'Nouvelle version creee avec succes.', versioned.idBOM);
  }

  function openAddComponent() {
    if (!selected) return;
    const firstStock = stocks[0];
    setDraftLineKind('component');
    setAssemblyItems(makeAssemblyItems(2));
    setDraftLine({
      ...emptyLine,
      idLigne: nextSkuFromList('LIGNE', selected.lignes.map((line) => line.idLigne)),
      matiere: firstStock
        ? { idMP: firstStock.idStock, nom: firstStock.produit, unite: 'pcs', stockDisponible: firstStock.quantite }
        : { ...emptyLine.matiere, idMP: `MP${Date.now().toString().slice(-4)}` },
    });
    setModal({ type: 'component' });
  }

  function selectStockComponent(stockId: string) {
    const stock = stocks.find((item) => item.idStock === stockId);
    if (!stock) return;
    setDraftLine({
      ...draftLine,
      matiere: {
        idMP: stock.idStock,
        nom: stock.produit,
        unite: draftLine.matiere.unite || 'pcs',
        stockDisponible: stock.quantite,
      },
    });
  }

  function changeLineKind(kind: 'component' | 'assembly') {
    setDraftLineKind(kind);
    if (kind === 'assembly') {
      setAssemblyItems(makeAssemblyItems(2));
      setDraftLine({
        ...draftLine,
        matiere: {
          idMP: nextSkuFromList('ASM', selected?.lignes.map((line) => line.matiere.idMP) || []),
          nom: 'Nouvel assemblage',
          unite: 'pcs',
          stockDisponible: 0,
        },
        quantite: 1,
      });
      return;
    }
    const firstStock = stocks[0];
    if (firstStock) {
      setDraftLine({
        ...draftLine,
        matiere: { idMP: firstStock.idStock, nom: firstStock.produit, unite: 'pcs', stockDisponible: firstStock.quantite },
      });
    }
  }

  function updateAssemblyCount(count: number) {
    setAssemblyItems((current) => {
      const next = [...current];
      const template = makeAssemblyItems(1)[0];
      while (next.length < count) next.push({ ...template });
      return next.slice(0, count);
    });
  }

  function updateAssemblyItem(index: number, patch: Partial<AssemblyDraftItem>) {
    setAssemblyItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  }

  function selectAssemblyStock(index: number, stockId: string) {
    const stock = stocks.find((item) => item.idStock === stockId);
    if (!stock) return;
    updateAssemblyItem(index, { stockId: stock.idStock, name: stock.produit });
  }

  function submitComponent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    if (draftLineKind === 'assembly' && assemblyItems.length < 2) {
      setError("Assemblage bloque: minimum 2 composants obligatoire.");
      return;
    }
    const lineToAdd = draftLineKind === 'assembly'
      ? { ...draftLine, matiere: { ...draftLine.matiere, nom: `${draftLine.matiere.nom} (${assemblyItems.map((item) => `${item.name} x${item.quantity} ${item.unit}`).join(' + ')})` } }
      : draftLine;
    const next = boms.map((bom) => bom.idBOM === selected.idBOM ? { ...bom, lignes: [...bom.lignes, lineToAdd] } : bom);
    persist(next, draftLineKind === 'assembly' ? 'Assemblage ajoute avec succes.' : 'Composant ajoute avec succes.');
    setModal(null);
  }

  function deleteComponent(lineId: string) {
    if (!selected) return;
    const next = boms.map((bom) => bom.idBOM === selected.idBOM ? { ...bom, lignes: bom.lignes.filter((line) => line.idLigne !== lineId) } : bom);
    persist(next, 'Composant supprime.');
  }

  function exportCsv() {
    const rows = [
      ['BOM', 'Produit', 'Version', 'Date', 'Ligne', 'Matiere', 'Quantite', 'Unite'],
      ...boms.flatMap((bom) => bom.lignes.map((line) => [
        bom.idBOM,
        bom.produit,
        bom.version,
        bom.dateCreation,
        line.idLigne,
        line.matiere.nom,
        String(line.quantite),
        line.matiere.unite,
      ])),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nomenclatures.csv';
    link.click();
    URL.revokeObjectURL(url);
    persist(boms, 'Export CSV genere.');
  }

  return (
    <AppLayout>
      <Header title="Nomenclatures (BOM)" subtitle="Gestion des bills of materials multi-niveaux"/>
      <div className="p-6 space-y-6">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}

        <div className="flex items-center justify-between">
          <div className="flex gap-2">
            <Btn variant="primary" onClick={openAddBom}><Plus size={14}/> Nouvelle BOM</Btn>
            <Btn variant="secondary" onClick={exportCsv}><Download size={14}/> Exporter</Btn>
          </div>
          <div className="flex gap-3 text-xs text-gray-500">
            <span>{boms.length} nomenclatures</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="space-y-2">
            <SectionHeader title="Nomenclatures"/>
            {boms.map((bom) => (
              <div key={bom.idBOM}
                onClick={() => setSelectedId(bom.idBOM)}
                className={`card cursor-pointer p-3 transition-all ${selected?.idBOM === bom.idBOM ? 'border-blue-400 bg-blue-50' : 'hover:border-blue-200'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-gray-800">{bom.idBOM}</p>
                    <p className="text-xs text-gray-500">{bom.produit}</p>
                  </div>
                  <ChevronRight size={14} className="text-gray-400"/>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700">{bom.version}</span>
                  <span className="text-xs text-gray-400">{bom.dateCreation}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="xl:col-span-2">
            {selected ? (
              <div className="space-y-4">
                <div className="card p-4">
                  <div className="mb-4 flex items-start justify-between">
                    <div>
                      <h2 className="text-base font-bold" style={{color:'#1a3a5c'}}>{selected.idBOM} - {selected.produit}</h2>
                      <p className="text-xs text-gray-400">Version {selected.version} - Creee le {selected.dateCreation}</p>
                    </div>
                    <div className="flex gap-2">
                      <Btn variant="secondary" small onClick={createNewVersion}><GitBranch size={12}/> Nouvelle version</Btn>
                      <Btn variant="primary" small onClick={openEditBom}>Modifier</Btn>
                    </div>
                  </div>
                  <div className="mb-4 grid grid-cols-3 gap-3">
                    <div className="rounded-lg bg-blue-50 p-3 text-center">
                      <p className="text-xs text-gray-500">Date actuelle</p>
                      <p className="text-lg font-bold" style={{color:'#1a3a5c'}}>{new Date().toISOString().slice(0, 10)}</p>
                    </div>
                    <div className="rounded-lg bg-green-50 p-3 text-center">
                      <p className="text-xs text-gray-500">Composants</p>
                      <p className="text-lg font-bold text-green-700">{selected.lignes.length}</p>
                    </div>
                    <div className="rounded-lg bg-purple-50 p-3 text-center">
                      <p className="text-xs text-gray-500">Version</p>
                      <p className="text-lg font-bold text-purple-700">{selected.version}</p>
                    </div>
                  </div>
                </div>

                <div className="card p-4">
                  <SectionHeader title="Composants (Lignes BOM)"
                    action={<Btn variant="secondary" small onClick={openAddComponent}><Plus size={12}/> Ajouter composant</Btn>}/>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-4 text-white shadow-inner">
                    <div className="flex items-center justify-between border-b border-white/10 pb-3">
                      <div className="flex items-center gap-3">
                        <span className="text-blue-300">▾</span>
                        <Box size={24} className="text-amber-300"/>
                        <div>
                          <p className="text-sm font-bold">{selected.produit || 'Produit fini'}</p>
                          <p className="text-xs text-slate-400">{selected.idBOM}</p>
                        </div>
                      </div>
                      <span className="font-mono text-sm text-amber-300">x1</span>
                    </div>
                    <div className="mt-3 ml-7 border-l border-slate-700 pl-5">
                      <div className="space-y-2">
                        {selected.lignes.map((line) => {
                          const isAssembly = line.matiere.idMP.startsWith('ASM-');
                          return (
                          <div key={line.idLigne} className={`flex items-center justify-between rounded-lg border px-3 py-2 transition-all ${isAssembly ? 'border-amber-400/30 bg-amber-400/10 hover:bg-amber-400/15' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}>
                            <div className="flex items-center gap-3">
                              <span className={isAssembly ? 'text-amber-300' : 'text-green-400'}>{isAssembly ? '▸' : '•'}</span>
                              {isAssembly ? <Layers size={20} className="text-amber-300"/> : <Cog size={20} className="text-slate-300"/>}
                              <div>
                                <p className="text-sm font-semibold">{line.matiere.nom}</p>
                                <p className="text-xs text-slate-400">{line.matiere.idMP} {isAssembly ? 'Assemblage' : 'Composant'}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-sm text-amber-300">x{line.quantite} {line.matiere.unite}</span>
                              <button onClick={() => deleteComponent(line.idLigne)} className="rounded-md bg-red-500/15 p-1.5 text-red-200 hover:bg-red-500/25">
                                <Trash2 size={13}/>
                              </button>
                            </div>
                          </div>
                        )})}
                        {selected.lignes.length === 0 && (
                          <div className="rounded-lg border border-dashed border-white/20 px-3 py-6 text-center text-xs text-slate-400">
                            Aucun composant. Ajoutez un composant ou un assemblage.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="card flex h-64 flex-col items-center justify-center p-8 text-gray-400">
                <GitBranch size={32} className="mb-3 text-blue-200"/>
                <p className="text-sm">Selectionnez une nomenclature pour voir le detail</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {modal?.type === 'bom' && (
        <Modal title={modal.mode === 'add' ? 'Nouvelle BOM' : 'Modifier BOM'} onClose={() => setModal(null)}>
          <form onSubmit={submitBom} className="grid grid-cols-2 gap-3">
            <input required readOnly placeholder="Code BOM" className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-600 outline-none" value={draftBom.idBOM} onChange={(e) => setDraftBom({ ...draftBom, idBOM: e.target.value })}/>
            <input required placeholder="Version" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draftBom.version} onChange={(e) => setDraftBom({ ...draftBom, version: e.target.value })}/>
            <input required placeholder="Produit" className="col-span-2 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draftBom.produit} onChange={(e) => setDraftBom({ ...draftBom, produit: e.target.value })}/>
            <div className="col-span-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700">
              Date actuelle: {new Date().toISOString().slice(0, 10)}
            </div>
            <button className="col-span-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white">Enregistrer</button>
          </form>
        </Modal>
      )}

      {modal?.type === 'component' && (
        <Modal title="Ajouter composant" onClose={() => setModal(null)}>
          <form onSubmit={submitComponent} className="grid grid-cols-2 gap-3">
            <select className="col-span-2 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draftLineKind} onChange={(e) => changeLineKind(e.target.value as 'component' | 'assembly')}>
              <option value="component">Composant</option>
              <option value="assembly">Assemblage</option>
            </select>
            <input required readOnly placeholder="Code ligne" className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-600 outline-none" value={draftLine.idLigne} onChange={(e) => setDraftLine({ ...draftLine, idLigne: e.target.value })}/>
            {draftLineKind === 'component' ? (
              <select required className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draftLine.matiere.idMP} onChange={(e) => selectStockComponent(e.target.value)}>
                {stocks.map((stock) => <option key={stock.idStock} value={stock.idStock}>{stock.produit}</option>)}
              </select>
            ) : (
              <input required readOnly placeholder="Code assemblage" className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-600 outline-none" value={draftLine.matiere.idMP} onChange={(e) => setDraftLine({ ...draftLine, matiere: { ...draftLine.matiere, idMP: e.target.value } })}/>
            )}
            <input required readOnly={draftLineKind === 'component'} placeholder={draftLineKind === 'assembly' ? 'Nom assemblage' : 'Nom composant'} className={`col-span-2 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ${draftLineKind === 'component' ? 'bg-gray-50' : ''}`} value={draftLine.matiere.nom} onChange={(e) => setDraftLine({ ...draftLine, matiere: { ...draftLine.matiere, nom: e.target.value } })}/>
            {draftLineKind === 'assembly' && (
              <div className="col-span-2 rounded-lg border border-blue-100 bg-blue-50 p-3">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-xs font-bold text-blue-700">Composants de l'assemblage - minimum 2</p>
                  <select className="rounded-lg border border-blue-200 bg-white px-2 py-1 text-xs font-semibold text-blue-700" value={assemblyItems.length} onChange={(e) => updateAssemblyCount(Number(e.target.value))}>
                    {ASSEMBLY_COUNT_OPTIONS.map((count) => <option key={count} value={count}>{count} composants</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  {assemblyItems.map((item, index) => (
                    <div key={index} className="grid gap-2 rounded-lg border border-blue-100 bg-white p-2 sm:grid-cols-[1.2fr_0.8fr_0.7fr]">
                      <select className="rounded-lg border border-gray-200 px-2 py-2 text-xs outline-none" value={item.stockId} onChange={(e) => selectAssemblyStock(index, e.target.value)}>
                        {stocks.map((stock) => <option key={stock.idStock} value={stock.idStock}>{stock.produit}</option>)}
                      </select>
                      <select className="rounded-lg border border-gray-200 px-2 py-2 text-xs outline-none" value={item.unit} onChange={(e) => updateAssemblyItem(index, { unit: e.target.value })}>
                        {UNIT_OPTIONS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                      </select>
                      <input required type="number" min={0.01} step={0.01} className="rounded-lg border border-gray-200 px-2 py-2 text-xs outline-none" value={item.quantity} onChange={(e) => updateAssemblyItem(index, { quantity: Number(e.target.value) })}/>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <select required className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draftLine.matiere.unite} onChange={(e) => setDraftLine({ ...draftLine, matiere: { ...draftLine.matiere, unite: e.target.value } })}>
              {UNIT_OPTIONS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
            </select>
            <input required type="number" min={0.01} step={0.01} placeholder="Quantite" className="col-span-2 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draftLine.quantite} onChange={(e) => setDraftLine({ ...draftLine, quantite: Number(e.target.value) })}/>
            <button className="col-span-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white">Ajouter composant</button>
          </form>
        </Modal>
      )}
    </AppLayout>
  );
}
