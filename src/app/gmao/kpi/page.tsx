'use client'
import { useEffect, useMemo, useState } from 'react'
import AppLayout from '@/components/AppLayout'
import { BarChart, DonutChart } from '@/components/Charts'
import { type ApiDashboardKpi, type ApiEquipement, type ApiOrdreTravail, type ApiParetoPanne, gmaoApi } from '@/lib/api'

const emptyKpi: ApiDashboardKpi = {
  equipements: { total: 0, operationnels: 0, enPanne: 0, enMaintenance: 0 },
  ordresTravail: { ouverts: 0, enCours: 0, planifies: 0, clos24h: 0 },
  maintenance: { mttrMoyen: 0, dispMoyenne: 0, complianceMoyenne: 0, coutMois: 0 },
  iot: { capteursActifs: 0, alertesActives: 0 },
  stocks: { piecesStockBas: 0, totalPieces: 0 },
}

export default function KPIPage() {
  const [kpi, setKpi] = useState<ApiDashboardKpi>(emptyKpi)
  const [mtbfMttr, setMtbfMttr] = useState<Array<{ equipement: { nom: string }; mtbf: number; mttr: number; disponibilite: number }>>([])
  const [disp7j, setDisp7j] = useState<Array<{ label: string; disponibilite: number }>>([])
  const [compliance, setCompliance] = useState<Array<{ plan: { nom: string }; equipement?: { nom?: string }; compliancePct: number }>>([])
  const [repartition, setRepartition] = useState<Array<{ _id: string; count: number }>>([])
  const [paretoPannes, setParetoPannes] = useState<ApiParetoPanne[]>([])
  const [paretoTotal, setParetoTotal] = useState(0)
  const [equipements, setEquipements] = useState<ApiEquipement[]>([])
  const [ordresTravail, setOrdresTravail] = useState<ApiOrdreTravail[]>([])
  const [machineReportOpen, setMachineReportOpen] = useState(false)
  const [selectedMachineId, setSelectedMachineId] = useState('')
  const [coutTotal, setCoutTotal] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    Promise.all([
      gmaoApi.getDashboardKpi(),
      gmaoApi.getMtbfMttr(),
      gmaoApi.getDisponibilite7j(),
      gmaoApi.getCompliance(),
      gmaoApi.getRepartitionOT(),
      gmaoApi.getParetoPannes(),
      gmaoApi.getCouts(),
      gmaoApi.getEquipements(),
      gmaoApi.getOrdresTravail(),
    ])
      .then(([dash, mtbf, disp, comp, rep, pareto, couts, apiEquipements, apiOrdresTravail]) => {
        if (!mounted) return
        
        setKpi(dash || emptyKpi)
        setMtbfMttr(Array.isArray(mtbf) ? mtbf : (mtbf as any)?.kpis || [])
        setDisp7j(Array.isArray(disp) ? disp : (disp as any)?.disponibilite7j || [])
        setCompliance(comp?.plans || [])
        setRepartition(rep?.parType || [])
        setParetoPannes(pareto?.pareto || [])
        setParetoTotal(pareto?.total || 0)
        setCoutTotal(couts?.coutTotal?.total || 0)
        
        const cleanEquipements = Array.isArray(apiEquipements) ? apiEquipements : (apiEquipements as any)?.data || []
        const cleanOrdres = Array.isArray(apiOrdresTravail) ? apiOrdresTravail : (apiOrdresTravail as any)?.data || []
        
        setEquipements(cleanEquipements)
        setOrdresTravail(cleanOrdres)
        
        if (cleanEquipements.length > 0) {
          const firstEq = cleanEquipements[0]
          setSelectedMachineId(firstEq?.mongoId || firstEq?.idEquipement || firstEq?._id || '')
        }
      })
      .catch(err => {
        if (mounted) setError(err instanceof Error ? err.message : 'Chargement KPI impossible')
      })
    return () => { mounted = false }
  }, [])

  const mtbfData = useMemo(() => {
    return Array.isArray(mtbfMttr) 
      ? mtbfMttr.slice(0, 6).map(item => ({
          label: item.equipement?.nom?.slice(0, 12) || 'Inconnu',
          value: item.mtbf || 0,
          color: item.mtbf >= 800 ? 'var(--success)' : item.mtbf >= 500 ? 'var(--primary)' : 'var(--warning)'
        }))
      : []
  }, [mtbfMttr])

  const mttrData = useMemo(() => {
    return Array.isArray(mtbfMttr)
      ? mtbfMttr.slice(0, 6).map(item => ({
          label: item.equipement?.nom?.slice(0, 12) || 'Inconnu',
          value: item.mttr || 0,
          color: item.mttr <= 4 ? 'var(--success)' : 'var(--warning)'
        }))
      : []
  }, [mtbfMttr])

  const dispData = useMemo(() => {
    return Array.isArray(disp7j)
      ? disp7j.map(d => ({
          label: d.label,
          value: d.disponibilite || 0,
          color: d.disponibilite >= 97 ? 'var(--success)' : d.disponibilite < 94 ? 'var(--danger)' : 'var(--primary)'
        }))
      : []
  }, [disp7j])

  const pie = useMemo(() => {
    const cleanRep = Array.isArray(repartition) ? repartition : []
    const total = cleanRep.reduce((sum, item) => sum + (item.count || 0), 0) || 1
    const colors: Record<string, string> = { preventive: '#2563EB', corrective: '#EF4444', predictive: '#14B8A6', regulatory: '#8B5CF6' }
    return cleanRep.map(item => ({
      label: item._id || 'Autre',
      value: Math.round((item.count || 0) / total * 100),
      color: colors[item._id] ?? '#64748B'
    }))
  }, [repartition])

  const paretoEquipementData = useMemo(() => {
    return paretoPannes.slice(0, 6).map((item, index) => ({
      label: item.equipement.length > 12 ? `${item.equipement.slice(0, 12)}...` : item.equipement,
      value: item.count,
      color: index === 0 ? 'var(--danger)' : item.cumul <= 80 ? 'var(--warning)' : 'var(--primary)',
    }))
  }, [paretoPannes])

  const complianceRows = useMemo(() => Array.isArray(compliance) ? compliance.slice(0, 8) : [], [compliance])

  const cleanEquipementsArr = useMemo(() => {
    return Array.isArray(equipements) ? equipements : (equipements as any)?.data || []
  }, [equipements])

  const selectedMachine = useMemo(() => {
    return cleanEquipementsArr.find((eq: any) => (eq.mongoId || eq.idEquipement || eq._id) === selectedMachineId)
  }, [cleanEquipementsArr, selectedMachineId])

  const selectedMachineKpi = useMemo(() => {
    return Array.isArray(mtbfMttr) 
      ? mtbfMttr.find(item => item.equipement?.nom === selectedMachine?.nom) 
      : undefined
  }, [mtbfMttr, selectedMachine])

  const selectedMachineOT = useMemo(() => {
    const cleanOT: ApiOrdreTravail[] = Array.isArray(ordresTravail) ? ordresTravail : (ordresTravail as any)?.data || []
    if (!selectedMachine) return []
    return cleanOT.filter((ot: ApiOrdreTravail) => 
      ot.equipementId === selectedMachine.mongoId || 
      ot.equipementId === selectedMachine.idEquipement || 
      ot.equipementId === selectedMachine._id ||
      ot.equipementNom === selectedMachine.nom
    )
  }, [ordresTravail, selectedMachine])

  const selectedMachineOpenOT = useMemo(() => {
    return selectedMachineOT.filter((ot: ApiOrdreTravail) => ot.statut !== 'closed')
  }, [selectedMachineOT])

  const kpis = useMemo(() => {
    const avgMtbf = Array.isArray(mtbfMttr) && mtbfMttr.length 
      ? Math.round(mtbfMttr.reduce((s, i) => s + (i.mtbf || 0), 0) / mtbfMttr.length) 
      : 0
    return [
      { c: 'kb', l: 'Disponibilité technique', v: `${kpi?.maintenance?.dispMoyenne || 0}%`, ok: (kpi?.maintenance?.dispMoyenne || 0) >= 95, s: 'Objectif > 95%' },
      { c: 'kg', l: 'MTBF moyen', v: `${avgMtbf}h`, ok: true, s: 'Depuis OT clôturés' },
      { c: 'kt', l: 'MTTR moyen', v: `${kpi?.maintenance?.mttrMoyen || 0}h`, ok: (kpi?.maintenance?.mttrMoyen || 0) <= 4, s: 'Objectif < 4h' },
      { c: 'ka', l: 'Compliance préventif', v: `${kpi?.maintenance?.complianceMoyenne || 0}%`, ok: (kpi?.maintenance?.complianceMoyenne || 0) >= 90, s: 'Objectif 90%' },
      { c: 'kg', l: 'OT ouverts', v: String(kpi?.ordresTravail?.ouverts || 0), ok: true, s: `${kpi?.ordresTravail?.enCours || 0} en cours` },
      { c: 'kb', l: 'Coût maint. / mois', v: `${coutTotal} DT`, ok: true, s: 'Depuis le budget' },
      { c: 'kt', l: 'Alertes IoT actives', v: String(kpi?.iot?.alertesActives || 0), ok: kpi?.iot?.alertesActives === 0, s: 'Supervision IoT' },
      { c: 'ka', l: 'Pièces stock bas', v: String(kpi?.stocks?.piecesStockBas || 0), ok: kpi?.stocks?.piecesStockBas === 0, s: `${kpi?.stocks?.totalPieces || 0} références` },
    ]
  }, [kpi, mtbfMttr, coutTotal])

  function downloadKpi(format: 'csv' | 'pdf') {
    if (format === 'pdf') {
      window.print()
      return
    }
    const rows = [['KPI', 'Valeur', 'Statut'], ...kpis.map(k => [k.l, k.v, k.s])]
    const csv = rows.map(row => row.join(';')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'kpi-gmao.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  function downloadMachineReport(format: 'csv' | 'pdf') {
    if (!selectedMachine) {
      setError('Sélectionne une machine pour générer le rapport.')
      return
    }
    if (format === 'pdf') {
      window.print()
      return
    }

    const rows = [
      ['Rapport machine', selectedMachine.nom],
      ['Code', selectedMachine.idEquipement],
      ['Type', selectedMachine.type],
      ['Localisation', selectedMachine.localisation],
      ['État', selectedMachine.etat],
      ['Disponibilité', `${selectedMachine.disponibilite}%`],
      ['MTBF', `${selectedMachineKpi?.mtbf ?? selectedMachine.mtbf} h`],
      ['MTTR', `${selectedMachineKpi?.mttr ?? selectedMachine.mttr} h`],
      ['OT total', String(selectedMachineOT.length)],
      ['OT ouverts', String(selectedMachineOpenOT.length)],
      [],
      ['OT', 'Date', 'Type', 'Priorité', 'Statut', 'Description'],
      ...selectedMachineOT.map((ot: ApiOrdreTravail) => [ot.idOT, ot.datePlanifiee, ot.typeOT, ot.priorite, ot.statut, ot.description]),
    ]
    const csv = rows.map(row => row.join(';')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `rapport-machine-${selectedMachine.idEquipement}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <AppLayout>
      <div className="ph flex ic jb">
        <div>
          <h1>KPI &amp; Rapports Gestion maintenance</h1>
          <p>Indicateurs calculés depuis le backend de maintenance</p>
        </div>
        <div className="flex g8">
          <button className="btn btn-primary btn-sm" onClick={() => setMachineReportOpen(true)}>Rapport machine</button>
          <button className="btn btn-secondary btn-sm" onClick={() => downloadKpi('csv')}>Excel</button>
          <button className="btn btn-secondary btn-sm" onClick={() => downloadKpi('pdf')}>PDF</button>
        </div>
      </div>
      {error && <div className="ab ab-3" style={{ marginBottom: 14, padding: '10px 14px' }}>{error}</div>}

      <div className="kpi-grid" style={{ marginBottom: 20 }}>
        {kpis.map(k => (
          <div key={k.l} className={`kpi ${k.c}`}>
            <div className="kpi-lbl">{k.l}</div>
            <div className="kpi-val">{k.v}</div>
            <div className={`kpi-sub ${k.ok ? 'tu' : 'td'}`}>{k.s}</div>
          </div>
        ))}
      </div>

      <div className="g2c" style={{ gap: 16, marginBottom: 16 }}>
        <div className="card" id="mtbf"><div className="ch"><span className="ct">MTBF par équipement (heures)</span></div><div className="cp"><BarChart data={mtbfData} height={120} /></div></div>
        <div className="card" id="mttr"><div className="ch"><span className="ct">MTTR par équipement (heures)</span></div><div className="cp"><BarChart data={mttrData} height={120} /></div></div>
        <div className="card"><div className="ch"><span className="ct">Disponibilité 7 jours</span></div><div className="cp"><BarChart data={dispData} height={90} /></div></div>
        <div className="card" id="repartition-ot">
          <div className="ch"><span className="ct">Répartition par type OT</span><span className="chip">Distribution</span></div>
          <div className="cp">{pie.length > 0 ? <DonutChart data={pie} size={120} /> : <div style={{ fontSize: 12.5, color: 'var(--t400)' }}>Aucun OT.</div>}</div>
        </div>
      </div>

      <div className="card" id="pareto" style={{ marginBottom: 16 }}>
        <div className="ch">
          <div>
            <span className="ct">Pareto des pannes par équipement</span>
            <div style={{ fontSize: 12, color: 'var(--t400)', marginTop: 4 }}>
              Classe les équipements qui provoquent le plus de pannes afin de repérer les priorités de maintenance.
            </div>
          </div>
          <span className="chip">{paretoTotal} panne(s)</span>
        </div>
        <div className="cp">
          {paretoPannes.length > 0 ? (
            <div className="g2c" style={{ gap: 16, alignItems: 'start' }}>
              <div>
                <BarChart data={paretoEquipementData} height={130} />
                <div style={{ fontSize: 12, color: 'var(--t500)', marginTop: 10 }}>
                  Les équipements en orange représentent la zone prioritaire jusqu'à environ 80% des pannes cumulées.
                </div>
              </div>
              <div className="tw">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Rang</th>
                      <th>Équipement</th>
                      <th>Pannes</th>
                      <th>Temps d'arrêt</th>
                      <th>Part</th>
                      <th>Cumul</th>
                      <th>Priorité</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paretoPannes.slice(0, 8).map(item => (
                      <tr key={item.equipementId || item.equipement}>
                        <td>#{item.rang}</td>
                        <td>
                          <div className="fw6">{item.equipement}</div>
                          {item.idEquipement && <div className="ts2">{item.idEquipement}</div>}
                        </td>
                        <td>{item.count}</td>
                        <td>{item.tempsArretHeures}h</td>
                        <td>{item.pourcentage}%</td>
                        <td>{item.cumul}%</td>
                        <td>
                          <span className={`badge ${item.cumul <= 80 ? 'badge-high' : 'badge-low'}`}>
                            {item.cumul <= 80 ? 'Prioritaire' : 'Surveillance'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: 'var(--t400)' }}>Aucune panne corrective clôturée.</div>
          )}
        </div>
      </div>

      <div className="card" id="mttf" style={{ marginBottom: 16 }}>
        <div className="ch"><span className="ct">MTTF</span><span className="chip">Analyse fiabilité</span></div>
        <div className="cp">
          <div style={{ fontSize: 12.5, color: 'var(--t500)' }}>
            Le MTTF sera affiché quand un calcul dédié sera disponible dans les données de fiabilité.
          </div>
        </div>
      </div>

      <div className="card">
        <div className="ch"><span className="ct">Compliance plan préventif par équipement</span></div>
        <div className="cp flex fc g12">
          {complianceRows.map(item => {
            const name = item.equipement?.nom || item.plan.nom
            return (
              <div key={item.plan.nom}>
                <div className="flex jb tsm" style={{ marginBottom: 5 }}>
                  <span className="fw5">{name}</span>
                  <span style={{ fontWeight: 700, color: item.compliancePct >= 90 ? 'var(--success)' : item.compliancePct >= 75 ? 'var(--warning)' : 'var(--danger)' }}>
                    {item.compliancePct}%
                  </span>
                </div>
                <div className="prog" style={{ height: 7 }}>
                  <div className={`pf ${item.compliancePct >= 90 ? 'pf-g' : item.compliancePct >= 75 ? 'pf-a' : 'pf-r'}`} style={{ width: `${item.compliancePct}%` }} />
                </div>
              </div>
            )
          })}
          {complianceRows.length === 0 && <div style={{ fontSize: 12.5, color: 'var(--t400)' }}>Aucun plan préventif actif.</div>}
        </div>
      </div>

      {machineReportOpen && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setMachineReportOpen(false) }}>
          <div className="modal" style={{ maxWidth: 780 }}>
            <div className="modal-h">
              <div>
                <div style={{ fontSize: 11, color: 'var(--t400)', fontWeight: 600 }}>RAPPORT MACHINE</div>
                <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>Sélectionner une machine</div>
              </div>
              <button className="cls" onClick={() => setMachineReportOpen(false)}>x</button>
            </div>
            <div className="modal-b flex fc g14">
              <div className="ir">
                <label className="irl" style={{ marginBottom: 4 }}>Machine</label>
                <select className="input" value={selectedMachineId} onChange={e => setSelectedMachineId(e.target.value)}>
                  {cleanEquipementsArr.map((eq: any) => (
                    <option key={eq.mongoId || eq.idEquipement || eq._id} value={eq.mongoId || eq.idEquipement || eq._id}>
                      {eq.nom} - {eq.localisation}
                    </option>
                  ))}
                </select>
              </div>

              {selectedMachine && (
                <>
                  <div className="g3c" style={{ gap: 10 }}>
                    <div className="sb"><div className="sbl">Disponibilité</div><div className="sbv">{selectedMachine.disponibilite}%</div></div>
                    <div className="sb"><div className="sbl">MTBF</div><div className="sbv">{selectedMachineKpi?.mtbf ?? selectedMachine.mtbf}h</div></div>
                    <div className="sb"><div className="sbl">MTTR</div><div className="sbv">{selectedMachineKpi?.mttr ?? selectedMachine.mttr}h</div></div>
                  </div>
                  <div className="g3c" style={{ gap: 10 }}>
                    <div className="sb"><div className="sbl">État</div><div className="sbv" style={{ fontSize: 13 }}>{selectedMachine.etat}</div></div>
                    <div className="sb"><div className="sbl">OT total</div><div className="sbv">{selectedMachineOT.length}</div></div>
                    <div className="sb"><div className="sbl">OT ouverts</div><div className="sbv">{selectedMachineOpenOT.length}</div></div>
                  </div>
                  <div className="tw">
                    <table className="table">
                      <thead>
                        <tr><th>OT</th><th>Date</th><th>Type</th><th>Priorité</th><th>Statut</th></tr>
                      </thead>
                      <tbody>
                        {selectedMachineOT.slice(0, 6).map((ot: ApiOrdreTravail) => (
                          <tr key={ot.idOT}>
                            <td>{ot.idOT}</td>
                            <td>{ot.datePlanifiee}</td>
                            <td>{ot.typeOT}</td>
                            <td>{ot.priorite}</td>
                            <td>{ot.statut}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {selectedMachineOT.length === 0 && <div style={{ padding: 22, textAlign: 'center', color: 'var(--t400)' }}>Aucun OT pour cette machine.</div>}
                  </div>
                  <div className="flex g8">
                    <button className="btn btn-primary" onClick={() => downloadMachineReport('csv')} style={{ flex: 1, justifyContent: 'center' }}>Télécharger rapport machine</button>
                    <button className="btn btn-secondary" onClick={() => downloadMachineReport('pdf')}>PDF</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  )
}
