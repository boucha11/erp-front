'use client';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { Btn, SectionHeader } from '@/gpao/components/ui';
import { Layers, Plus, ChevronRight, Clock, Cpu, Download, Trash2, X } from 'lucide-react';
import { GAMMES, MACHINES } from '@/gpao/lib/data';
import { formatSku, nextSkuFromList } from '@/gpao/lib/sku';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { GammeFabrication, Operation } from '@/gpao/types';

const STORAGE_KEY = 'gpao_gammes';

type ModalState =
  | { type: 'gamme'; mode: 'add' | 'edit' }
  | { type: 'operation'; mode: 'add' | 'edit'; operation?: Operation }
  | null;

const emptyGamme: GammeFabrication = {
  idGamme: '',
  produit: '',
  nom: '',
  version: 'v1.0',
  operations: [],
};

const emptyOperation: Operation = {
  idOperation: '',
  nom: '',
  tempsExecution: 30,
  centreCharge: '',
};

function cleanProductName(value: string) {
  return value.replace(/^gamme\s+/i, '').replace(/\s+gamme\s*/i, ' ').trim();
}

function operationCode(index: number) {
  return formatSku('OP', index);
}

function normalizeOperations(gamme: GammeFabrication): GammeFabrication {
  return {
    ...gamme,
    produit: cleanProductName(gamme.produit),
    operations: gamme.operations.map((operation, index) => ({
      ...operation,
      idOperation: operationCode(index + 1),
    })),
  };
}

function normalizeGammes(gammes: GammeFabrication[]) {
  return gammes.map(normalizeOperations);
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

function nextVersion(version: string) {
  const match = version.match(/v(\d+)\.(\d+)/i);
  if (!match) return 'v1.1';
  return `v${match[1]}.${Number(match[2]) + 1}`;
}

export default function GammesPage() {
  const [gammes, setGammes] = useState<GammeFabrication[]>(normalizeGammes(GAMMES));
  const [selectedId, setSelectedId] = useState('');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<ModalState>(null);
  const [draftGamme, setDraftGamme] = useState<GammeFabrication>(emptyGamme);
  const [draftOperation, setDraftOperation] = useState<Operation>(emptyOperation);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = normalizeGammes(JSON.parse(stored) as GammeFabrication[]);
        setGammes(parsed);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        setSelectedId(parsed[0]?.idGamme || '');
        return;
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
    setSelectedId(GAMMES[0]?.idGamme || '');
  }, []);

  const filteredGammes = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return gammes;
    return gammes.filter((g) =>
      [g.idGamme, g.nom, g.produit, g.version, ...g.operations.map((op) => `${op.nom} ${op.centreCharge}`)]
        .join(' ')
        .toLowerCase()
        .includes(needle)
    );
  }, [gammes, query]);

  const selected = useMemo(() => gammes.find((g) => g.idGamme === selectedId) || null, [gammes, selectedId]);

  function persist(nextGammes: GammeFabrication[], message: string, nextSelectedId = selectedId) {
    const normalized = normalizeGammes(nextGammes);
    setGammes(normalized);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    setSelectedId(nextSelectedId);
    setSuccess(message);
    setError('');
    setTimeout(() => setSuccess(''), 3000);
  }

  function refresh() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      setGammes(normalizeGammes(JSON.parse(stored) as GammeFabrication[]));
    }
    setSuccess('Donnees actualisees.');
    setTimeout(() => setSuccess(''), 2500);
  }

  function openAddGamme() {
    setDraftGamme({ ...emptyGamme, idGamme: nextSkuFromList('GAM', gammes.map((gamme) => gamme.idGamme)), nom: 'Assemblage', version: 'v1.0' });
    setModal({ type: 'gamme', mode: 'add' });
  }

  function openEditGamme() {
    if (!selected) return;
    setDraftGamme(selected);
    setModal({ type: 'gamme', mode: 'edit' });
  }

  function submitGamme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (gammes.some((g) => g.idGamme === draftGamme.idGamme && g.idGamme !== selected?.idGamme)) {
      setError('Ce code gamme existe deja.');
      return;
    }
    if (modal?.type === 'gamme' && modal.mode === 'edit') {
      if (!selected) return;
      persist(gammes.map((g) => g.idGamme === selected?.idGamme ? { ...draftGamme, idGamme: selected.idGamme, version: selected.version, produit: cleanProductName(draftGamme.produit), operations: selected.operations } : g), 'Gamme modifiee avec succes.', selected.idGamme);
    } else {
      persist([...gammes, { ...draftGamme, produit: cleanProductName(draftGamme.produit) }], 'Nouvelle gamme ajoutee avec succes.', draftGamme.idGamme);
    }
    setModal(null);
  }

  function duplicateGamme() {
    if (!selected) return;
    const copy = {
      ...selected,
      idGamme: `${selected.idGamme}-CP${Date.now().toString().slice(-3)}`,
      version: nextVersion(selected.version),
      nom: `${selected.nom} copie`,
    };
    persist([...gammes, copy], 'Gamme dupliquee avec succes.', copy.idGamme);
  }

  function openAddOperation() {
    if (!selected) return;
    setDraftOperation({ ...emptyOperation, idOperation: operationCode(selected.operations.length + 1), centreCharge: MACHINES[0]?.nom || '' });
    setModal({ type: 'operation', mode: 'add' });
  }

  function openEditOperation(operation: Operation) {
    const operationIndex = selected?.operations.findIndex((op) => op.idOperation === operation.idOperation) ?? 0;
    setDraftOperation({ ...operation, idOperation: selected ? operationCode(operationIndex + 1) : operation.idOperation });
    setModal({ type: 'operation', mode: 'edit', operation });
  }

  function submitOperation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const editIndex = modal?.type === 'operation' && modal.mode === 'edit'
      ? selected.operations.findIndex((op) => op.idOperation === modal.operation?.idOperation)
      : -1;
    const nextOperations = editIndex >= 0
      ? selected.operations.map((op, index) => index === editIndex ? draftOperation : op)
      : [...selected.operations, draftOperation];
    persist(gammes.map((g) => g.idGamme === selected.idGamme ? { ...g, operations: nextOperations } : g), modal?.type === 'operation' && modal.mode === 'edit' ? 'Operation modifiee.' : 'Operation ajoutee.');
    setModal(null);
  }

  function deleteOperation(operationId: string) {
    if (!selected) return;
    persist(gammes.map((g) => g.idGamme === selected.idGamme ? { ...g, operations: g.operations.filter((op) => op.idOperation !== operationId) } : g), 'Operation supprimee.');
  }

  function exportCsv() {
    const rows = [
      ['Gamme', 'Produit', 'Nom', 'Version', 'Operation', 'Nom operation', 'Temps', 'Centre'],
      ...gammes.flatMap((g) => g.operations.map((op) => [
        g.idGamme,
        g.produit,
        g.nom,
        g.version,
        op.idOperation,
        op.nom,
        String(op.tempsExecution),
        op.centreCharge,
      ])),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gammes-fabrication.csv';
    link.click();
    URL.revokeObjectURL(url);
    setSuccess('Export CSV genere.');
  }

  return (
    <AppLayout>
      <Header
        title="Gammes de Fabrication"
        subtitle="Sequences d'operations & centres de charge"
        searchValue={query}
        onSearch={setQuery}
        onRefresh={refresh}
      />
      <div className="p-6 space-y-4">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}

        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">{filteredGammes.length} gamme(s) affichee(s) / {gammes.length} enregistree(s)</p>
          <div className="flex gap-2">
            <Btn variant="secondary" onClick={exportCsv}><Download size={14}/> Exporter</Btn>
            <Btn variant="primary" onClick={openAddGamme}><Plus size={14}/> Nouvelle gamme</Btn>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="space-y-2">
            <SectionHeader title="Gammes"/>
            {filteredGammes.map((g) => (
              <div key={g.idGamme} onClick={() => setSelectedId(g.idGamme)}
                className={`card cursor-pointer p-3 transition-all ${selected?.idGamme===g.idGamme?'border-blue-400 bg-blue-50':'hover:border-blue-200'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-gray-800">{g.idGamme}</p>
                    <p className="text-xs text-gray-500">{g.produit}</p>
                  </div>
                  <ChevronRight size={14} className="text-gray-400"/>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700">{g.version}</span>
                  <span className="text-xs text-gray-400">{g.operations.length} operations</span>
                </div>
                <p className="mt-1 text-xs font-medium text-gray-600">{g.nom}</p>
              </div>
            ))}
          </div>

          <div className="xl:col-span-2">
            {selected ? (
              <div className="space-y-4">
                <div className="card p-4">
                  <div className="mb-3 flex items-start justify-between">
                    <div>
                      <h2 className="text-base font-bold" style={{color:'#1a3a5c'}}>{selected.nom}</h2>
                      <p className="text-xs text-gray-400">{selected.idGamme} - Version {selected.version} - {selected.produit}</p>
                    </div>
                    <div className="flex gap-2">
                      <Btn variant="secondary" small onClick={duplicateGamme}>Dupliquer</Btn>
                      <Btn variant="primary" small onClick={openEditGamme}>Modifier</Btn>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-lg bg-blue-50 p-3 text-center">
                      <p className="text-xs text-gray-500">Nb Operations</p>
                      <p className="text-xl font-bold" style={{color:'#1a3a5c'}}>{selected.operations.length}</p>
                    </div>
                    <div className="rounded-lg bg-green-50 p-3 text-center">
                      <p className="text-xs text-gray-500">Temps total</p>
                      <p className="text-xl font-bold text-green-700">{selected.operations.reduce((a,o) => a + o.tempsExecution, 0)} min</p>
                    </div>
                    <div className="rounded-lg bg-purple-50 p-3 text-center">
                      <p className="text-xs text-gray-500">Centres utilises</p>
                      <p className="text-xl font-bold text-purple-700">{new Set(selected.operations.map((o) => o.centreCharge)).size}</p>
                    </div>
                  </div>
                </div>

                <div className="card p-4">
                  <SectionHeader title="Sequence d'operations"
                    action={<Btn variant="secondary" small onClick={openAddOperation}><Plus size={12}/> Ajouter operation</Btn>}/>
                  <div className="space-y-3">
                    {selected.operations.map((op, idx) => (
                      <div key={op.idOperation} className="flex items-center gap-3">
                        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{background:'#1a3a5c'}}>{idx+1}</div>
                        <div className="card flex flex-1 items-center justify-between p-3">
                          <div>
                            <p className="text-sm font-bold text-gray-800">{op.nom}</p>
                            <p className="font-mono text-xs text-gray-400">{op.idOperation}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1 text-xs text-gray-500">
                              <Clock size={11}/> <span className="font-semibold">{op.tempsExecution} min</span>
                            </div>
                            <div className="flex items-center gap-1 text-xs text-gray-500">
                              <Cpu size={11}/> <span className="font-medium">{op.centreCharge}</span>
                            </div>
                            <Btn variant="secondary" small onClick={() => openEditOperation(op)}>Editer</Btn>
                            <Btn variant="danger" small onClick={() => deleteOperation(op.idOperation)}><Trash2 size={11}/></Btn>
                          </div>
                        </div>
                      </div>
                    ))}
                    {selected.operations.length === 0 && <p className="rounded-lg bg-gray-50 p-4 text-center text-sm text-gray-400">Aucune operation.</p>}
                  </div>
                </div>
              </div>
            ) : (
              <div className="card flex h-64 flex-col items-center justify-center p-8 text-gray-400">
                <Layers size={32} className="mb-3 text-blue-200"/>
                <p className="text-sm">Selectionnez une gamme pour voir le detail</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {modal?.type === 'gamme' && (
        <Modal title={modal.mode === 'add' ? 'Nouvelle gamme' : 'Modifier gamme'} onClose={() => setModal(null)}>
          <form onSubmit={submitGamme} className="grid grid-cols-2 gap-3">
            <input required readOnly={modal.mode === 'edit'} placeholder="Code gamme" className={`rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ${modal.mode === 'edit' ? 'bg-gray-50 text-gray-500' : ''}`} value={draftGamme.idGamme} onChange={(e) => setDraftGamme({ ...draftGamme, idGamme: e.target.value })}/>
            <input required readOnly={modal.mode === 'edit'} placeholder="Version" className={`rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ${modal.mode === 'edit' ? 'bg-gray-50 text-gray-500' : ''}`} value={draftGamme.version} onChange={(e) => setDraftGamme({ ...draftGamme, version: e.target.value })}/>
            <input required placeholder="Produit sans le mot Gamme" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draftGamme.produit} onChange={(e) => setDraftGamme({ ...draftGamme, produit: cleanProductName(e.target.value) })}/>
            <input required placeholder="Nom gamme" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draftGamme.nom} onChange={(e) => setDraftGamme({ ...draftGamme, nom: e.target.value })}/>
            <button className="col-span-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white">Enregistrer</button>
          </form>
        </Modal>
      )}

      {modal?.type === 'operation' && (
        <Modal title={modal.mode === 'add' ? 'Ajouter operation' : 'Modifier operation'} onClose={() => setModal(null)}>
          <form onSubmit={submitOperation} className="grid grid-cols-2 gap-3">
            <input required readOnly placeholder="Code operation" className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-500 outline-none" value={draftOperation.idOperation} onChange={(e) => setDraftOperation({ ...draftOperation, idOperation: e.target.value })}/>
            <input required type="number" min={1} placeholder="Temps min" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draftOperation.tempsExecution} onChange={(e) => setDraftOperation({ ...draftOperation, tempsExecution: Number(e.target.value) })}/>
            <input required placeholder="Nom operation" className="col-span-2 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draftOperation.nom} onChange={(e) => setDraftOperation({ ...draftOperation, nom: e.target.value })}/>
            <select required className="col-span-2 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={draftOperation.centreCharge} onChange={(e) => setDraftOperation({ ...draftOperation, centreCharge: e.target.value })}>
              {MACHINES.map((machine) => <option key={machine.idMachine} value={machine.nom}>{machine.nom}</option>)}
            </select>
            <button className="col-span-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white">Enregistrer operation</button>
          </form>
        </Modal>
      )}
    </AppLayout>
  );
}
