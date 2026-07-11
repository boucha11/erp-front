'use client';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { KpiCard, ProgressBar, StatusBadge, SectionHeader } from '@/gpao/components/ui';
import { MAIN_OEUVRE, MACHINES } from '@/gpao/lib/data';
import { AlertTriangle, Clock, PackageCheck, UserRoundCheck, Users } from 'lucide-react';
import { useEffect, useState } from 'react';

const MAIN_OEUVRE_ANOMALY_STORAGE_KEY = 'gpao_main_oeuvre_anomalies';
const MAIN_OEUVRE_ANOMALY_EVENT = 'gpao_main_oeuvre_anomalies_changed';

type AtelierAnomaly = {
  id: string;
  machine: string;
  ofId?: string;
  description: string;
  date: string;
  statut: string;
};

export default function MainOeuvrePage() {
  const [atelierAnomalies, setAtelierAnomalies] = useState<AtelierAnomaly[]>([]);
  const heures = MAIN_OEUVRE.reduce((sum, p) => sum + p.heuresSemaine, 0);
  const pieces = MAIN_OEUVRE.reduce((sum, p) => sum + p.piecesProduites, 0);
  const rebuts = MAIN_OEUVRE.reduce((sum, p) => sum + p.piecesRebutees, 0);
  const postes = new Set(MAIN_OEUVRE.map(p => p.poste)).size;

  useEffect(() => {
    const load = () => setAtelierAnomalies(JSON.parse(localStorage.getItem(MAIN_OEUVRE_ANOMALY_STORAGE_KEY) || '[]') as AtelierAnomaly[]);
    load();
    window.addEventListener(MAIN_OEUVRE_ANOMALY_EVENT, load);
    window.addEventListener('storage', load);
    return () => {
      window.removeEventListener(MAIN_OEUVRE_ANOMALY_EVENT, load);
      window.removeEventListener('storage', load);
    };
  }, []);

  return (
    <AppLayout>
      <Header title="Main d'oeuvre" subtitle="Profils, heures, pieces et affectations machine"/>
      <div className="p-6 space-y-6">
        <div className="grid grid-cols-4 gap-4">
          <KpiCard title="Personnes actives" value={MAIN_OEUVRE.filter(p => p.statut === 'Actif').length} icon={<UserRoundCheck size={16}/>} color="#1a3a5c"/>
          <KpiCard title="Heures semaine" value={heures} unit="h" icon={<Clock size={16}/>} color="#2563eb"/>
          <KpiCard title="Pieces produites" value={pieces} icon={<PackageCheck size={16}/>} color="#10b981" subtitle={`${rebuts} rebuts`}/>
          <KpiCard title="Main d'oeuvre" value={postes} unit="postes" icon={<Users size={16}/>} color="#f59e0b" subtitle={`${MAIN_OEUVRE.length} operateurs`}/>
        </div>

        <div className="card p-4">
          <SectionHeader title="Anomalies atelier signalees"/>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {atelierAnomalies.slice(0, 6).map((item) => (
              <div key={item.id} className="rounded-lg border border-amber-100 bg-amber-50 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-amber-700">{item.id}</span>
                  <span className="rounded bg-white px-2 py-0.5 text-[11px] font-bold text-amber-700">{item.statut}</span>
                </div>
                <p className="text-sm font-bold text-gray-800">{item.machine}</p>
                <p className="text-xs text-gray-500">OF: {item.ofId || '-'}</p>
                <p className="mt-2 text-xs text-gray-700">{item.description}</p>
                <p className="mt-2 text-[11px] text-gray-400">{item.date}</p>
              </div>
            ))}
            {atelierAnomalies.length === 0 && (
              <div className="col-span-full rounded-lg border border-dashed border-gray-200 p-6 text-center text-xs text-gray-400">
                <AlertTriangle size={18} className="mx-auto mb-2 text-gray-300"/>
                Aucune anomalie atelier signalee.
              </div>
            )}
          </div>
        </div>

        <div>
          <SectionHeader title="Profils operateurs"/>
          <div className="grid grid-cols-3 gap-4">
            {MAIN_OEUVRE.map(person => {
              const machine = MACHINES.find(m => m.idMachine === person.machineId);
              const qualite = Math.round(((person.piecesProduites - person.piecesRebutees) / person.piecesProduites) * 100);
              return (
                <div key={person.id} className="card p-4">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-[#2d5a9e] text-white flex items-center justify-center text-sm font-bold">
                        {person.prenom.charAt(0)}{person.nom.charAt(0)}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-gray-800">{person.prenom} {person.nom}</p>
                        <p className="text-xs text-gray-400">{person.poste}</p>
                      </div>
                    </div>
                    <StatusBadge status={person.statut}/>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mb-4">
                    <div className="rounded-lg bg-gray-50 p-2">
                      <p className="text-[11px] text-gray-400">Machine</p>
                      <p className="text-xs font-bold text-gray-800 truncate">{machine?.nom || 'Non assigne'}</p>
                    </div>
                    <div className="rounded-lg bg-gray-50 p-2">
                      <p className="text-[11px] text-gray-400">Equipe</p>
                      <p className="text-xs font-bold text-gray-800">{person.equipe}</p>
                    </div>
                    <div className="rounded-lg bg-gray-50 p-2">
                      <p className="text-[11px] text-gray-400">Heures</p>
                      <p className="text-xs font-bold text-gray-800">{person.heuresSemaine}h</p>
                    </div>
                    <div className="rounded-lg bg-gray-50 p-2">
                      <p className="text-[11px] text-gray-400">Main d'oeuvre</p>
                      <p className="text-xs font-bold text-gray-800 truncate">{person.poste}</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-gray-500">Pieces bonnes</span>
                        <span className="font-semibold">{person.piecesProduites - person.piecesRebutees} / {person.piecesProduites}</span>
                      </div>
                      <ProgressBar value={qualite} color={qualite >= 98 ? '#10b981' : '#f59e0b'}/>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-gray-500">Presence</span>
                        <span className="font-semibold">{person.presence}%</span>
                      </div>
                      <ProgressBar value={person.presence} color="#2563eb"/>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card p-4">
          <SectionHeader title="Synthese par personne"/>
          <div className="overflow-x-auto rounded-xl border border-blue-100">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Personne</th><th>Main d'oeuvre</th><th>Machine</th><th>Heures</th><th>Taux</th><th>Pieces</th><th>Rebuts</th><th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {MAIN_OEUVRE.map(person => {
                  const machine = MACHINES.find(m => m.idMachine === person.machineId);
                  return (
                    <tr key={person.id}>
                      <td className="font-semibold">{person.prenom} {person.nom}</td>
                      <td>{person.poste}</td>
                      <td>{machine?.nom || 'Non assigne'}</td>
                      <td>{person.heuresSemaine}h</td>
                      <td>{person.tauxHoraire} TND/h</td>
                      <td>{person.piecesProduites}</td>
                      <td>{person.piecesRebutees}</td>
                      <td><StatusBadge status={person.statut}/></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
