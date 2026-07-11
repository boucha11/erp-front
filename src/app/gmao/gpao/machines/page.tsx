'use client';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { KpiCard, StatusBadge, Btn, TrsGauge, SectionHeader } from '@/gpao/components/ui';
import { Cpu, Plus, AlertTriangle, CheckCircle, Clock, Banknote, UserRound, PackageCheck, Settings, X } from 'lucide-react';
import { CENTRES_CHARGE, MACHINES, MAIN_OEUVRE } from '@/gpao/lib/data';
import { gmaoApi } from '@/gpao/lib/api';
import { nextSkuFromList } from '@/gpao/lib/sku';
import type { CentreCharge, Machine } from '@/gpao/types';

type ModalState =
  | { type: 'centre'; centre: CentreCharge }
  | { type: 'calendar'; centre: CentreCharge }
  | { type: 'history'; machine: Machine; details?: { historique: unknown[]; ordres: Array<Record<string, unknown>> } }
  | { type: 'iot'; machine: Machine }
  | { type: 'newCentre' }
  | { type: 'newMachine' }
  | null;

const emptyMachine: Omit<Machine, 'mongoId'> = {
  idMachine: '',
  nom: '',
  statut: 'En service',
  centreCharge: 'Usinage',
  trs: 80,
  heuresTravaillees: 0,
  coutHoraire: 0,
  payeTotal: 0,
  operateurId: '',
  piecesProduites: 0,
};

function mergeMachines(apiMachines: Machine[]) {
  const map = new Map<string, Machine>();
  MACHINES.forEach((m) => map.set(m.idMachine, m));
  apiMachines.forEach((m) => map.set(m.idMachine, m));
  return Array.from(map.values());
}

function buildCentres(apiCentres: CentreCharge[], machines: Machine[]) {
  const map = new Map<string, CentreCharge>();
  CENTRES_CHARGE.forEach((c) => map.set(c.nom, { ...c, machines: [] }));
  apiCentres.forEach((c) => map.set(c.nom, { ...c, machines: [] }));
  return Array.from(map.values()).map((c) => ({
    ...c,
    machines: machines.filter((m) => m.centreCharge === c.nom),
  }));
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

export default function MachinesPage() {
  const [zeroMode, setZeroMode] = useState('off');
  const [zeroCustomLabel, setZeroCustomLabel] = useState('MATERIEL');
  const [machines, setMachines] = useState<Machine[]>(MACHINES);
  const [centres, setCentres] = useState<CentreCharge[]>(CENTRES_CHARGE);
  const [modal, setModal] = useState<ModalState>(null);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [newCentre, setNewCentre] = useState({ idCentre: '', nom: '', capacite: 80 });
  const [newMachine, setNewMachine] = useState<Omit<Machine, 'mongoId'>>(emptyMachine);

  async function loadData() {
    try {
      const [machineRes, centreRes] = await Promise.all([
        gmaoApi.machines(),
        gmaoApi.centresCharge(),
      ]);
      const mergedMachines = mergeMachines(machineRes.data || []);
      setMachines(mergedMachines);
      setCentres(buildCentres(centreRes.data || [], mergedMachines));
      setError('');
    } catch {
      const mergedMachines = mergeMachines([]);
      setMachines(mergedMachines);
      setCentres(buildCentres([], mergedMachines));
      setError('Backend indisponible: affichage des donnees locales.');
    }
  }

  useEffect(() => {
    setZeroMode(localStorage.getItem('gpao_zero_mode') || 'off');
    setZeroCustomLabel(localStorage.getItem('gpao_zero_custom_label') || 'MATERIEL');
    loadData();
  }, []);

  const stats = useMemo(() => {
    const enService = machines.filter((m) => m.statut === 'En service').length;
    const enPanne = machines.filter((m) => m.statut === 'En panne').length;
    const enMaint = machines.filter((m) => m.statut === 'En maintenance').length;
    const heuresTotal = machines.reduce((sum, m) => sum + (m.heuresTravaillees || 0), 0);
    const payeTotal = machines.reduce((sum, m) => sum + (m.payeTotal || 0), 0);
    return { enService, enPanne, enMaint, heuresTotal, payeTotal };
  }, [machines]);

  function showZero(value?: number, suffix = '') {
    if (!value) {
      if (zeroMode === 'off') return 'OFF';
      if (zeroMode === 'mo') return 'MO';
      if (zeroMode === 'of') return 'OF';
      if (zeroMode === 'custom') return zeroCustomLabel || '0';
      return `0${suffix}`;
    }
    return `${value}${suffix}`;
  }

  function flash(message: string) {
    setSuccess(message);
    setTimeout(() => setSuccess(''), 3500);
  }

  async function submitCentre(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await gmaoApi.createCentreCharge(newCentre);
      await loadData();
      setModal(null);
      setNewCentre({ idCentre: '', nom: '', capacite: 80 });
      flash('Centre ajoute avec succes en BD.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur ajout centre.');
    } finally {
      setSaving(false);
    }
  }

  async function submitMachine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await gmaoApi.createMachine({ ...newMachine, payeTotal: (newMachine.heuresTravaillees || 0) * (newMachine.coutHoraire || 0) });
      await loadData();
      setModal(null);
      setNewMachine(emptyMachine);
      flash('Machine ajoutee avec succes en BD.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur ajout machine.');
    } finally {
      setSaving(false);
    }
  }

  async function createOt(machine: Machine) {
    setSaving(true);
    setError('');
    try {
      await gmaoApi.createOrdreTravail({
        idMachine: machine.idMachine,
        machineMongoId: machine.mongoId,
        machineNom: machine.nom,
        centreCharge: machine.centreCharge,
        titre: `Intervention ${machine.nom}`,
        description: `OT cree depuis la page machines pour ${machine.nom}`,
        priorite: machine.statut === 'En panne' ? 'urgente' : 'normale',
      });
      await loadData();
      flash('Ordre de travail cree avec succes en BD.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur creation OT.');
    } finally {
      setSaving(false);
    }
  }

  async function openHistory(machine: Machine) {
    setModal({ type: 'history', machine });
    try {
      const details = await gmaoApi.machineDetails(machine.mongoId || machine.idMachine);
      setModal({ type: 'history', machine, details });
    } catch {
      setModal({ type: 'history', machine, details: { historique: [], ordres: [] } });
    }
  }

  function openNewCentre() {
    setNewCentre({ idCentre: nextSkuFromList('CC', centres.map((centre) => centre.idCentre)), nom: '', capacite: 80 });
    setModal({ type: 'newCentre' });
  }

  function openNewMachine() {
    setNewMachine({
      ...emptyMachine,
      idMachine: nextSkuFromList('MACHINE', machines.map((machine) => machine.idMachine)),
      centreCharge: centres[0]?.nom || emptyMachine.centreCharge,
    });
    setModal({ type: 'newMachine' });
  }

  return (
    <AppLayout>
      <Header title="Machines & Centres de Charge" subtitle="Referentiel equipements, TRS, heures et paie"/>
      <div className="p-6 space-y-6">
        {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{success}</div>}
        {error && <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">{error}</div>}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <KpiCard title="Total machines" value={machines.length} icon={<Cpu size={16}/>} color="#1a3a5c"/>
          <KpiCard title="En service" value={stats.enService} icon={<CheckCircle size={16}/>} color="#10b981"/>
          <KpiCard title="Heures travaillees" value={stats.heuresTotal} unit="h" icon={<Clock size={16}/>} color="#2563eb"/>
          <KpiCard title="Paie machines" value={stats.payeTotal} unit="TND" icon={<Banknote size={16}/>} color="#f59e0b" subtitle={`${stats.enPanne + stats.enMaint} indisponible(s)`}/>
        </div>

        <div>
          <SectionHeader title="Centres de Charge"
            action={<Btn variant="primary" small onClick={openNewCentre}><Plus size={12}/> Nouveau centre</Btn>}/>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
            {centres.map((c) => (
              <div key={c.idCentre} className="card p-4">
                <div className="mb-2 flex items-start justify-between">
                  <div>
                    <p className="text-sm font-bold" style={{color:'#1a3a5c'}}>{c.nom}</p>
                    <p className="text-xs text-gray-400">{c.idCentre}</p>
                  </div>
                  <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">{c.capacite}h/sem</span>
                </div>
                <p className="text-xs text-gray-500">{c.machines.length} machine(s)</p>
                <div className="mt-3 flex gap-2 border-t border-gray-50 pt-3">
                  <Btn variant="secondary" small className="flex-1 justify-center" onClick={() => setModal({ type: 'centre', centre: c })}>Voir</Btn>
                  <Btn variant="secondary" small className="flex-1 justify-center" onClick={() => setModal({ type: 'calendar', centre: c })}>Calendrier</Btn>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <SectionHeader title="Etat machines, main d'oeuvre et TRS"
            action={<Btn variant="primary" small onClick={openNewMachine}><Plus size={12}/> Ajouter machine</Btn>}/>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            {machines.map((m) => {
              const operateur = MAIN_OEUVRE.find((o) => o.id === m.operateurId);
              return (
                <div key={m.idMachine} className={`card p-4 ${m.statut === 'En panne' ? 'border-red-200 bg-red-50/30' : m.statut === 'En maintenance' ? 'border-amber-200 bg-amber-50/30' : ''}`}>
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-gray-800">{m.nom}</p>
                      <p className="text-xs text-gray-400">{m.idMachine} - {m.centreCharge}</p>
                    </div>
                    <StatusBadge status={m.statut}/>
                  </div>

                  <div className="mb-3 grid grid-cols-2 gap-2">
                    {[
                      { icon: <Clock size={13}/>, label: 'Heures', value: showZero(m.heuresTravaillees, 'h') },
                      { icon: <Banknote size={13}/>, label: 'Paye', value: showZero(m.payeTotal, ' TND') },
                      { icon: <PackageCheck size={13}/>, label: 'Pieces', value: showZero(m.piecesProduites) },
                      { icon: <UserRound size={13}/>, label: 'Operateur', value: operateur ? `${operateur.prenom} ${operateur.nom}` : 'Non assigne' },
                    ].map((item) => (
                      <div key={item.label} className="rounded-lg bg-gray-50 p-2">
                        <div className="flex items-center gap-1 text-gray-400">{item.icon}<span className="text-[11px]">{item.label}</span></div>
                        <p className="mt-0.5 truncate text-xs font-bold text-gray-800">{item.value}</p>
                      </div>
                    ))}
                  </div>

                  {m.statut === 'En service' && m.trs ? (
                    <div className="flex items-center gap-4">
                      <TrsGauge value={m.trs}/>
                      <div className="flex-1 space-y-2">
                        {[
                          ['Disponibilite', Math.min(100, m.trs + 5), '#3b82f6'],
                          ['Performance', Math.max(0, m.trs - 2), '#10b981'],
                          ['Qualite', 98, '#7c3aed'],
                        ].map(([label, value, color]) => (
                          <div key={label as string}>
                            <div className="mb-0.5 flex justify-between text-xs">
                              <span className="text-gray-500">{label as string}</span>
                              <span className="font-semibold">{value as number}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-gray-100">
                              <div className="h-1.5 rounded-full" style={{width:`${value as number}%`, background: color as string}}/>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className={`rounded-lg py-4 text-center ${m.statut==='En panne'?'bg-red-100 text-red-600':'bg-amber-100 text-amber-700'}`}>
                      <AlertTriangle size={20} className="mx-auto mb-1"/>
                      <p className="text-xs font-semibold">{m.statut}</p>
                      <Btn variant={m.statut==='En panne'?'danger':'secondary'} small className="mt-2" onClick={() => createOt(m)}><Settings size={11}/> Creer OT</Btn>
                    </div>
                  )}

                  <div className="mt-3 flex gap-2 border-t border-gray-100 pt-3">
                    <Btn variant="secondary" small className="flex-1 justify-center" onClick={() => openHistory(m)}>Historique</Btn>
                    <Btn variant="secondary" small className="flex-1 justify-center" onClick={() => setModal({ type: 'iot', machine: m })}>Capteurs IoT</Btn>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {modal?.type === 'newCentre' && (
        <Modal title="Nouveau centre de charge" onClose={() => setModal(null)}>
          <form onSubmit={submitCentre} className="grid gap-3">
            <input required readOnly placeholder="Code automatique" className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-bold text-gray-700 outline-none" value={newCentre.idCentre}/>
            <input required placeholder="Nom du centre" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={newCentre.nom} onChange={(e) => setNewCentre({ ...newCentre, nom: e.target.value })}/>
            <input required type="number" min={0} placeholder="Capacite h/sem" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={newCentre.capacite} onChange={(e) => setNewCentre({ ...newCentre, capacite: Number(e.target.value) })}/>
            <button disabled={saving} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{saving ? 'Enregistrement...' : 'Ajouter en BD'}</button>
          </form>
        </Modal>
      )}

      {modal?.type === 'newMachine' && (
        <Modal title="Ajouter machine" onClose={() => setModal(null)}>
          <form onSubmit={submitMachine} className="grid grid-cols-2 gap-3">
            <input required readOnly placeholder="Code automatique" className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-bold text-gray-700 outline-none" value={newMachine.idMachine}/>
            <input required placeholder="Nom machine" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={newMachine.nom} onChange={(e) => setNewMachine({ ...newMachine, nom: e.target.value })}/>
            <select className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={newMachine.centreCharge} onChange={(e) => setNewMachine({ ...newMachine, centreCharge: e.target.value })}>
              {centres.map((c) => <option key={c.idCentre} value={c.nom}>{c.nom}</option>)}
            </select>
            <select className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={newMachine.statut} onChange={(e) => setNewMachine({ ...newMachine, statut: e.target.value as Machine['statut'] })}>
              <option>En service</option>
              <option>En panne</option>
              <option>En maintenance</option>
              <option>Arret</option>
            </select>
            <input type="number" min={0} max={100} placeholder="TRS %" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={newMachine.trs} onChange={(e) => setNewMachine({ ...newMachine, trs: Number(e.target.value) })}/>
            <input type="number" min={0} placeholder="Heures" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={newMachine.heuresTravaillees} onChange={(e) => setNewMachine({ ...newMachine, heuresTravaillees: Number(e.target.value) })}/>
            <input type="number" min={0} placeholder="Cout horaire" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={newMachine.coutHoraire} onChange={(e) => setNewMachine({ ...newMachine, coutHoraire: Number(e.target.value) })}/>
            <input type="number" min={0} placeholder="Pieces produites" className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none" value={newMachine.piecesProduites} onChange={(e) => setNewMachine({ ...newMachine, piecesProduites: Number(e.target.value) })}/>
            <button disabled={saving} className="col-span-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{saving ? 'Enregistrement...' : 'Ajouter en BD'}</button>
          </form>
        </Modal>
      )}

      {modal?.type === 'centre' && (
        <Modal title={`Centre ${modal.centre.nom}`} onClose={() => setModal(null)}>
          <div className="space-y-3 text-sm">
            <p><b>Code:</b> {modal.centre.idCentre}</p>
            <p><b>Capacite:</b> {modal.centre.capacite}h/sem</p>
            <p><b>Machines:</b> {modal.centre.machines.map((m) => m.nom).join(', ') || 'Aucune machine'}</p>
          </div>
        </Modal>
      )}

      {modal?.type === 'calendar' && (
        <Modal title={`Calendrier ${modal.centre.nom}`} onClose={() => setModal(null)}>
          <div className="grid grid-cols-5 gap-2 text-center text-xs">
            {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven'].map((day) => (
              <div key={day} className="rounded-lg bg-blue-50 p-3">
                <p className="font-bold text-blue-700">{day}</p>
                <p className="mt-1 text-gray-500">{Math.round(modal.centre.capacite / 5)}h</p>
              </div>
            ))}
          </div>
        </Modal>
      )}

      {modal?.type === 'history' && (
        <Modal title={`Historique ${modal.machine.nom}`} onClose={() => setModal(null)}>
          <div className="space-y-2 text-sm">
            {(modal.details?.ordres || []).length === 0 ? <p className="text-gray-500">Aucun OT trouve en BD.</p> : modal.details?.ordres.map((ot) => (
              <div key={String(ot._id)} className="rounded-lg bg-gray-50 p-3">
                <p className="font-semibold">{String(ot.numero || 'OT')}</p>
                <p className="text-xs text-gray-500">{String(ot.titre || '')}</p>
              </div>
            ))}
          </div>
        </Modal>
      )}

      {modal?.type === 'iot' && (
        <Modal title={`Capteurs IoT ${modal.machine.nom}`} onClose={() => setModal(null)}>
          <div className="grid gap-2 text-sm">
            {['temperature', 'vibration', 'courant'].map((capteur) => (
              <div key={capteur} className="rounded-lg bg-gray-50 p-3">
                <p className="font-semibold capitalize">{capteur}</p>
                <p className="text-xs text-gray-500">Topic: gmao/iot/capteurs/{modal.machine.idMachine}/{capteur}</p>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </AppLayout>
  );
}
