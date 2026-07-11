'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import AppLayout from '@/components/AppLayout'
import { EQ_DOT_CLS, OT_TYPE_CLS, OT_TYPE_LABEL, PRIO_LABEL, STAT_CLS, STAT_LABEL } from '@/data/gmao'
import { type ApiAlerteIA, type ApiDashboardKpi, type ApiEquipement, type ApiOrdreTravail, gmaoApi } from '@/lib/api'

const emptyKpi: ApiDashboardKpi = {
  equipements: { total: 0, operationnels: 0, enPanne: 0, enMaintenance: 0 },
  ordresTravail: { ouverts: 0, enCours: 0, planifies: 0, clos24h: 0 },
  maintenance: { mttrMoyen: 0, dispMoyenne: 0, complianceMoyenne: 0, coutMois: 0 },
  iot: { capteursActifs: 0, alertesActives: 0 },
  stocks: { piecesStockBas: 0, totalPieces: 0 },
}

export default function Dashboard() {
  const [kpi, setKpi] = useState<ApiDashboardKpi>(emptyKpi)
  const [ordresTravail, setOrdresTravail] = useState<ApiOrdreTravail[]>([])
  const [equipements, setEquipements] = useState<ApiEquipement[]>([])
  const [alertesIA, setAlertesIA] = useState<ApiAlerteIA[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    
    Promise.all([
      gmaoApi.getDashboardKpi(),
      gmaoApi.getOrdresTravail(), // getOrdresTravail n'attend pas d'argument et renvoie un tableau brut
      gmaoApi.getEquipements({ limit: 6 }), // getEquipements est paginé
      gmaoApi.getAlertes(),
    ])
      .then(([apiKpi, otsRes, eqsRes, alertes]) => {
        if (!mounted) return
        setKpi(apiKpi)
        setOrdresTravail(otsRes) // otsRes est directement le tableau ApiOrdreTravail[]
        setEquipements(eqsRes.data) // Extraction de la propriété .data pour l'API paginée
        setAlertesIA(alertes)
      })
      .catch(err => {
        if (mounted) setError(err instanceof Error ? err.message : 'Chargement du tableau de bord impossible')
      })
      
    return () => { mounted = false }
  }, [])

  const activeAlerts = alertesIA.filter(a => a.statut === 'active')
  
  return (
    <AppLayout>
      <div className="ph flex ic jb">
        <div>
          <h1>Tableau de bord de gestion de la maintenance</h1>
          <p>Vue en temps réel du parc de machines, des alertes et de la performance de la maintenance</p>
        </div>
        <div className="flex g8">
          <Link href="/gmao/ordres-travail?openCreate=1" className="btn btn-primary btn-sm">+ Créer un OT</Link>
        </div>
      </div>
      
      {error && <div className="ab ab-3" style={{ marginBottom: 14, padding: '10px 14px' }}>{error}</div>}

      {activeAlerts[0] && (
        <div className="ab ab-3 mt8" style={{ marginBottom: 18 }}>
          <span style={{ fontSize: 20, flexShrink: 0 }}>!</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--danger-t)' }}>Alerte active - {activeAlerts[0].equipementNom}</div>
            <div style={{ fontSize: 12.5, color: '#B91C1C', marginTop: 2 }}>{activeAlerts[0].description}</div>
          </div>
          <Link href="/gmao/iot" className="btn btn-danger btn-sm" style={{ flexShrink: 0 }}>Voir l'alerte</Link>
        </div>
      )}

      <div className="kpi-grid">
        {[
          { c: 'kb', l: 'Disponibilité du parc', v: `${kpi.maintenance.dispMoyenne}%`, s: `${kpi.equipements.operationnels}/${kpi.equipements.total} opérationnels`, tc: '' },
          { c: 'ka', l: 'OT ouverts', v: String(kpi.ordresTravail.ouverts), s: `${kpi.ordresTravail.enCours} en cours - ${kpi.ordresTravail.planifies} planifiés`, tc: '' },
          { c: 'kg', l: 'Équipements', v: String(kpi.equipements.total), s: `${kpi.equipements.enPanne} en panne`, tc: kpi.equipements.enPanne ? 'td' : '' },
          { c: 'kr', l: 'MTTR moyen', v: `${kpi.maintenance.mttrMoyen}h`, s: 'Interventions clôturées', tc: '' },
          { c: 'kt', l: 'Conformité préventif', v: `${kpi.maintenance.complianceMoyenne}%`, s: 'Plans de maintenance', tc: kpi.maintenance.complianceMoyenne >= 90 ? 'tu' : 'td' },
          { c: 'kp', l: 'Capteurs IoT actifs', v: String(kpi.iot.capteursActifs), s: `${kpi.iot.alertesActives} alertes actives`, tc: '' },
        ].map(item => (
          <div key={item.l} className={`kpi ${item.c}`}>
            <div className="kpi-lbl">{item.l}</div>
            <div className="kpi-val">{item.v}</div>
            <div className={`kpi-sub ${item.tc}`}>{item.s}</div>
          </div>
        ))}
      </div>

      <div className="g2c" style={{ gap: 16, marginBottom: 16 }}>
        <div className="card">
          <div className="ch"><span className="ct">Synthèse du parc</span><span className="badge badge-info">{kpi.equipements.total} machines</span></div>
          <div className="cp flex fc g10">
            {[
              { label: 'Opérationnels', value: kpi.equipements.operationnels, color: 'var(--success)', badge: 'badge-success' },
              { label: 'En maintenance', value: kpi.equipements.enMaintenance, color: 'var(--primary)', badge: 'badge-info' },
              { label: 'En panne', value: kpi.equipements.enPanne, color: 'var(--danger)', badge: 'badge-danger' },
            ].map(item => {
              const total = Math.max(1, kpi.equipements.total)
              const pct = Math.round((item.value / total) * 100)
              return (
                <div key={item.label} className="flex ic g10">
                  <div style={{ width: 112, fontSize: 12.5, fontWeight: 600 }}>{item.label}</div>
                  <div style={{ flex: 1, height: 9, borderRadius: 999, background: 'var(--bg)', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: item.color }} />
                  </div>
                  <span className={`badge ${item.badge}`} style={{ width: 70, justifyContent: 'center' }}>{item.value} ({pct}%)</span>
                </div>
              )
            })}
            <div className="sep" />
            <div className="flex g8 fw">
              <div className="sb" style={{ flex: 1 }}><div className="sbl">Disponibilité moyenne</div><div className="sbv">{kpi.maintenance.dispMoyenne}%</div></div>
              <div className="sb" style={{ flex: 1 }}><div className="sbl">MTTR moyen</div><div className="sbv">{kpi.maintenance.mttrMoyen}h</div></div>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="ch"><span className="ct">Alertes IoT actives</span><span className="badge badge-danger">{activeAlerts.length} actives</span></div>
          <div className="cp flex fc g8">
            {activeAlerts.slice(0, 3).map(a => (
              <div key={a.id} className={`ab ab-${a.niveau}`} style={{ padding: '9px 12px' }}>
                <span style={{ fontSize: 16, flexShrink: 0 }}>{a.niveau === 3 ? '!' : a.niveau === 2 ? 'Attention' : 'Info'}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="flex ic g6" style={{ marginBottom: 2 }}>
                    <span style={{ fontWeight: 700, fontSize: 12.5 }}>{a.equipementNom}</span>
                    <span className={`badge ${a.niveau === 3 ? 'badge-danger' : a.niveau === 2 ? 'badge-warning' : 'badge-info'}`} style={{ fontSize: 10 }}>Niv.{a.niveau}</span>
                  </div>
                  <div className="trunc" style={{ fontSize: 12, color: 'var(--t500)' }}>{a.description}</div>
                  <div style={{ fontSize: 11, color: 'var(--t400)', marginTop: 2 }}>Confiance : <strong>{Math.round(a.scoreConfiance * 100)}%</strong> - {a.modele} - {a.delaiPrevu}</div>
                </div>
              </div>
            ))}
            {activeAlerts.length === 0 && <div style={{ fontSize: 12.5, color: 'var(--t400)' }}>Aucune alerte active.</div>}
            <Link href="/gmao/iot" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }}>Voir toutes les alertes</Link>
          </div>
        </div>
      </div>

      <div className="g2c" style={{ gap: 16 }}>
        <div className="card">
          <div className="ch"><span className="ct">Ordres de travail récents</span><Link href="/gmao/ordres-travail" style={{ fontSize: 12.5, color: 'var(--primary)', textDecoration: 'none', fontWeight: 500 }}>Voir tout</Link></div>
          <div className="tw">
            <table className="table">
              <thead><tr><th>N° OT</th><th>Équipement</th><th>Type</th><th>Priorité</th><th>Statut</th></tr></thead>
              <tbody>
                {ordresTravail.slice(0, 5).map(ot => (
                  <tr key={ot.idOT}>
                    <td><span className="mono fw5" style={{ fontSize: 11.5, color: 'var(--t400)' }}>{ot.idOT}</span></td>
                    <td><div className="fw6" style={{ fontSize: 12.5 }}>{ot.equipementNom}</div></td>
                    <td><span className={`badge ${OT_TYPE_CLS[ot.typeOT]}`}>{OT_TYPE_LABEL[ot.typeOT]}</span></td>
                    <td><span className={`badge badge-${ot.priorite}`}>{PRIO_LABEL[ot.priorite]}</span></td>
                    <td><span className={`badge ${STAT_CLS[ot.statut]}`}>{STAT_LABEL[ot.statut]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex fc g14">
          <div className="card" style={{ flex: 1 }}>
            <div className="ch"><span className="ct">État du parc de machines</span><Link href="/gmao/equipements" style={{ fontSize: 12.5, color: 'var(--primary)', textDecoration: 'none', fontWeight: 500 }}>Détails</Link></div>
            <div className="cp flex fc g10">
              {equipements.slice(0, 6).map(eq => (
                <div key={eq.idEquipement} className="flex ic g10">
                  <span className={`dot ${EQ_DOT_CLS[eq.etat]}`} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="fw6 trunc" style={{ fontSize: 12.5 }}>{eq.nom}</div>
                    <div style={{ fontSize: 11, color: 'var(--t400)' }}>{eq.localisation}</div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: eq.disponibilite >= 95 ? 'var(--success)' : eq.disponibilite >= 90 ? 'var(--warning)' : 'var(--danger)' }}>{eq.disponibilite}%</div>
                    <div style={{ fontSize: 10.5, color: 'var(--t400)' }}>MTBF {eq.mtbf}h</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  )
}