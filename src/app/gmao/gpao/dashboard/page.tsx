'use client';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { KpiCard, ProgressBar, StatusBadge } from '@/gpao/components/ui';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts';
import { Activity, AlertTriangle, CheckCircle, Clock, Cpu, Package, ShieldCheck, ClipboardList } from 'lucide-react';
import { ORDRES_FABRICATION, MACHINES, STOCKS, CHART_TRS, CHART_PRODUCTION, NON_CONFORMITES } from '@/gpao/lib/data';

export default function DashboardPage() {
  const activeMachines = MACHINES.filter((m) => m.trs && m.trs > 0);
  const avgTRS = Math.round(activeMachines.reduce((sum, machine) => sum + (machine.trs || 0), 0) / Math.max(1, activeMachines.length));
  const ofsEnCours = ORDRES_FABRICATION.filter((of) => of.statut === 'En cours').length;
  const machinesEnPanne = MACHINES.filter((m) => m.statut === 'En panne' || m.statut === 'En maintenance').length;
  const stocksEnAlerte = STOCKS.filter((s) => s.quantite <= s.seuilAlerte);
  const ncOuvertes = NON_CONFORMITES.filter((nc) => nc.statut !== 'Clôturée');

  return (
    <AppLayout>
      <Header title="Tableau de Bord" subtitle="Vue temps reel / GPAO industriel"/>
      <div className="space-y-5 p-6">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
          <KpiCard title="TRS Global" value={avgTRS} unit="%" icon={<Activity size={17}/>} color="#1557FF" trend={2.1} subtitle="Objectif atelier 85%"/>
          <KpiCard title="OF en cours" value={ofsEnCours} icon={<ClipboardList size={17}/>} color="#00B4A6" subtitle={`${ORDRES_FABRICATION.length} ordres total`}/>
          <KpiCard title="Stocks alerte" value={stocksEnAlerte.length} icon={<Package size={17}/>} color="#F59E0B" subtitle="Seuil minimum atteint"/>
          <KpiCard title="Machines indispo" value={machinesEnPanne} icon={<Cpu size={17}/>} color="#EF4444" subtitle="Panne ou maintenance"/>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1fr_340px]">
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-tight text-[#0F172A]">TRS semaine en cours</h2>
              <span className="rounded-full bg-[#EEF2FF] px-2 py-1 font-mono text-[11px] font-semibold text-[#1557FF]">OEE</span>
            </div>
            <ResponsiveContainer width="100%" height={210}>
              <BarChart data={CHART_TRS} barSize={26}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF2FF"/>
                <XAxis dataKey="jour" tick={{fontSize:11, fill:'#94A3B8'}} axisLine={false} tickLine={false}/>
                <YAxis domain={[60, 100]} tick={{fontSize:11, fill:'#94A3B8'}} axisLine={false} tickLine={false}/>
                <Tooltip formatter={(v) => [`${v}%`, 'TRS']}/>
                <Bar dataKey="trs" fill="#1557FF" radius={[6,6,0,0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-tight text-[#0F172A]">Production mensuelle</h2>
              <span className="rounded-full bg-[#ECFDF5] px-2 py-1 font-mono text-[11px] font-semibold text-[#10B981]">PF/WIP</span>
            </div>
            <ResponsiveContainer width="100%" height={210}>
              <LineChart data={CHART_PRODUCTION}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF2FF"/>
                <XAxis dataKey="mois" tick={{fontSize:11, fill:'#94A3B8'}} axisLine={false} tickLine={false}/>
                <YAxis tick={{fontSize:11, fill:'#94A3B8'}} axisLine={false} tickLine={false}/>
                <Tooltip/>
                <Line type="monotone" dataKey="produit" stroke="#1557FF" strokeWidth={3} dot={{r:3}}/>
                <Line type="monotone" dataKey="rebut" stroke="#EF4444" strokeWidth={3} dot={{r:3}}/>
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-tight text-[#0F172A]">TRS machines</h2>
              <span className="text-xs font-semibold text-[#94A3B8]">{activeMachines.length} actives</span>
            </div>
            <div className="space-y-4">
              {activeMachines.slice(0, 5).map((machine) => {
                const color = (machine.trs || 0) >= 85 ? '#10B981' : (machine.trs || 0) >= 70 ? '#F59E0B' : '#EF4444';
                return (
                  <div key={machine.idMachine}>
                    <div className="mb-1 flex justify-between gap-3 text-xs">
                      <span className="truncate font-semibold text-[#475569]">{machine.nom}</span>
                      <span className="font-mono font-bold" style={{color}}>{machine.trs}%</span>
                    </div>
                    <ProgressBar value={machine.trs || 0} color={color}/>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-tight text-[#0F172A]">Ordres de fabrication recents</h2>
              <Clock size={15} className="text-[#94A3B8]"/>
            </div>
            <div className="space-y-2">
              {ORDRES_FABRICATION.slice(0, 6).map((of) => (
                <div key={of.idOF} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 rounded-lg bg-[#F8FAFC] p-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#0F172A]">{of.idOF} - {of.produit}</p>
                    <div className="mt-2"><ProgressBar value={of.avancement} color="#1557FF" showLabel={false}/></div>
                  </div>
                  <StatusBadge status={of.statut}/>
                  <span className="font-mono text-xs font-bold text-[#475569]">{of.avancement}%</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="card p-5">
              <div className="mb-4 flex items-center gap-2">
                <AlertTriangle size={16} className="text-[#F59E0B]"/>
                <h2 className="text-sm font-bold tracking-tight text-[#0F172A]">Alertes stocks</h2>
              </div>
              <div className="space-y-2">
                {stocksEnAlerte.map((stock) => (
                  <div key={stock.idStock} className="rounded-lg border border-[#FFF8EC] bg-[#FFF8EC] p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#0F172A]">{stock.produit}</p>
                        <p className="font-mono text-[11px] text-[#94A3B8]">{stock.emplacement}</p>
                      </div>
                      <StatusBadge status={stock.type}/>
                    </div>
                    <p className="mt-2 font-mono text-xs font-bold text-[#EF4444]">{stock.quantite} / {stock.seuilAlerte}</p>
                  </div>
                ))}
                {stocksEnAlerte.length === 0 && <EmptyLine icon={<CheckCircle size={16}/>} text="Aucune alerte stock"/>}
              </div>
            </div>

            <div className="card p-5">
              <div className="mb-4 flex items-center gap-2">
                <ShieldCheck size={16} className="text-[#EF4444]"/>
                <h2 className="text-sm font-bold tracking-tight text-[#0F172A]">Non-conformites</h2>
              </div>
              <div className="space-y-2">
                {ncOuvertes.map((nc) => (
                  <div key={nc.id} className="rounded-lg border border-[#FEF2F2] bg-[#FEF2F2] p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#0F172A]">{nc.id} - {nc.produit}</p>
                        <p className="mt-1 line-clamp-2 text-xs text-[#475569]">{nc.cause}</p>
                      </div>
                      <StatusBadge status={nc.statut}/>
                    </div>
                  </div>
                ))}
                {ncOuvertes.length === 0 && <EmptyLine icon={<CheckCircle size={16}/>} text="Aucune NC ouverte"/>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

function EmptyLine({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed border-[#E2E6F0] p-4 text-xs font-semibold text-[#94A3B8]">
      {icon}
      {text}
    </div>
  );
}
