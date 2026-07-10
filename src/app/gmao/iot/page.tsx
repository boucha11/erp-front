'use client'
import { useState, useEffect, useRef } from 'react'
import AppLayout from '@/components/AppLayout'
import { type ApiAlerteIA, type ApiCapteurIoT, gmaoApi } from '@/lib/api'

const LC: Record<string, string> = { ok: 'var(--success)', warn: 'var(--warning)', crit: 'var(--danger)' }
const LL: Record<string, string> = { ok: 'OK', warn: 'WARN', crit: 'CRIT' }
type PredictionKpi = Awaited<ReturnType<typeof gmaoApi.getMtbfMttr>>[number]

function addDaysFromNow(days: number) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function predictionRows(kpis: PredictionKpi[]) {
  return kpis
    .filter(row => row.nbPannes > 0 && row.mtbf > 0)
    .map(row => {
      const predictedDays = Math.max(1, Math.round(row.mtbf / 24))
      return {
        id: row.equipement.idEquipement,
        eq: row.equipement.nom,
        nbPannes: row.nbPannes,
        mtbf: row.mtbf,
        mttr: row.mttr,
        disponibilite: row.disponibilite,
        predictedDays,
        nextFailure: addDaysFromNow(predictedDays),
      }
    })
}

function capteurEquipementNom(c: ApiCapteurIoT) {
  return typeof c.equipement === 'object' ? c.equipement?.nom ?? 'Équipement' : 'Équipement'
}

function minutesSince(value?: string) {
  if (!value) return '0 min'
  const minutes = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60000))
  return minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`
}

function SCard({ c, v }: { c: ApiCapteurIoT; v: number }) {
  const pct = Math.min(100, Math.round((v / c.seuilCritique) * 100))
  const col = LC[c.niveau]
  return (
    <div className={`sensor s-${c.niveau}`}>
      <div className="flex jb ia" style={{ marginBottom: 6 }}>
        <div>
          <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--t500)' }}>{c.typeCapteur}</div>
          <div style={{ fontSize: 11, color: 'var(--t400)', marginTop: 1 }}>{capteurEquipementNom(c)}</div>
        </div>
        <div style={{ padding: '2px 7px', borderRadius: 99, fontSize: 10, fontWeight: 700, background: `${col}20`, color: col }}>
          {LL[c.niveau]}
        </div>
      </div>
      <div className="flex ic g4" style={{ marginBottom: 8 }}>
        <span className="sensor-val" style={{ color: c.niveau === 'ok' ? 'var(--t900)' : col }}>{v.toFixed(1)}</span>
        <span style={{ fontSize: 12.5, color: 'var(--t400)' }}>{c.unite}</span>
      </div>
      <div className="prog">
        <div className={`pf ${c.niveau === 'crit' ? 'pf-r' : c.niveau === 'warn' ? 'pf-a' : 'pf-g'}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="flex jb tm" style={{ fontSize: 10, marginTop: 3 }}>
        <span>0 {c.unite}</span>
        <span>⚠️ {c.seuilAlerte}</span>
        <span>🔴 {c.seuilCritique}</span>
      </div>
      <div style={{ fontSize: 10.5, color: 'var(--t400)', marginTop: 4 }}>
        {c.idCapteur} - MAJ il y a {minutesSince(c.derniereMaj)}
      </div>
    </div>
  )
}

export default function IoTPage() {
  const [tab, setTab] = useState<'sensors' | 'alerts' | 'pred' | 'perf'>('sensors')
  const [alertesIA, setAlertesIA] = useState<ApiAlerteIA[]>([])
  const [capteurs, setCapteurs] = useState<ApiCapteurIoT[]>([])
  const [predictionKpis, setPredictionKpis] = useState<PredictionKpi[]>([])
  const [workingId, setWorkingId] = useState('')
  const [error, setError] = useState('')
  const [live, setLive] = useState<Record<string, number>>({})
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    let mounted = true

    Promise.all([gmaoApi.getAlertes(), gmaoApi.getCapteurs(), gmaoApi.getMtbfMttr()])
      .then(([alertes, apiCapteurs, apiPredictionKpis]) => {
        if (!mounted) return
        setAlertesIA(alertes)
        setCapteurs(apiCapteurs)
        setPredictionKpis(apiPredictionKpis)
        setLive(Object.fromEntries(apiCapteurs.map(c => [c.idCapteur, c.valeur])))

        // Lancement du setInterval uniquement APRES la récupération initiale réussie des données
        timerRef.current = setInterval(() => {
          setLive(prev => {
            const n = { ...prev }
            Object.keys(n).forEach(id => {
              n[id] = parseFloat((n[id] * (1 + (Math.random() - .5) * .025)).toFixed(1))
            })
            return n
          })
        }, 5000)
      })
      .catch(() => {
        if (mounted) {
          setAlertesIA([])
          setPredictionKpis([])
          setError('Erreur lors de la récupération des données de supervision.')
        }
      })

    return () => {
      mounted = false
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  // Mémorisations basiques basées sur les états
  const active = alertesIA.filter(a => a.statut === 'active')
  const critical = active.filter(a => a.niveau === 3).length
  const warning = active.filter(a => a.niveau === 2).length
  const treated = alertesIA.filter(a => a.statut === 'treated').length
  const okCapteurs = capteurs.filter(c => c.niveau === 'ok').length
  const capteursOkPct = capteurs.length ? Math.round((okCapteurs / capteurs.length) * 100) : 0
  const predictionList = predictionRows(predictionKpis)
  const avgConfidence = alertesIA.length ? Math.round((alertesIA.reduce((sum, a) => sum + a.scoreConfiance, 0) / alertesIA.length) * 100) : 0

  const modelStats = Object.values(
    alertesIA.reduce<Record<string, { modele: string; count: number; confidence: number; critical: number }>>((acc, alert) => {
      const key = alert.modele || 'Modèle de seuil'
      acc[key] ??= { modele: key, count: 0, confidence: 0, critical: 0 }
      acc[key].count += 1
      acc[key].confidence += alert.scoreConfiance
      if (alert.niveau === 3) acc[key].critical += 1
      return acc
    }, {})
  ).map(item => ({ ...item, confidence: Math.round((item.confidence / item.count) * 100) }))

  function replaceAlerte(updated: ApiAlerteIA) {
    setAlertesIA(items => items.map(item => item.mongoId === updated.mongoId || item.id === updated.id ? updated : item))
  }

  async function handleIgnorer(a: ApiAlerteIA) {
    if (!a.mongoId) return setError('Identifiant Données manquant pour cette alerte.')
    setWorkingId(a.mongoId)
    setError('')
    try {
      replaceAlerte(await gmaoApi.ignorerAlerte(a.mongoId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action impossible')
    } finally {
      setWorkingId('')
    }
  }

  async function handleCreerOT(a: ApiAlerteIA) {
    if (!a.mongoId) return setError('Identifiant Données manquant pour cette alerte.')
    setWorkingId(a.mongoId)
    setError('')
    try {
      const result = await gmaoApi.creerOTDepuisAlerte(a.mongoId)
      replaceAlerte(result.alerte)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création OT impossible')
    } finally {
      setWorkingId('')
    }
  }

  return (
    <AppLayout>
      <div className="ph flex ic jb">
        <div>
          <h1>Supervision IoT simulée</h1>
          <p>Actualisation régulière - détection par seuils</p>
        </div>
        <div className="flex g8">
          <div className="ts"><span className="dot dot-ok" />{capteurs.length}/{capteurs.length} capteurs actifs</div>
          <div className="ta">🚨 {active.length} alertes</div>
        </div>
      </div>

      {error && <div className="ab ab-3" style={{ marginBottom: 14, padding: '10px 14px' }}>{error}</div>}

      <div className="kpi-grid" style={{ marginBottom: 20 }}>
        {[
          { c: 'kt', l: 'Capteurs actifs', v: `${okCapteurs}/${capteurs.length}`, s: `${capteursOkPct}% OK` },
          { c: 'kg', l: 'Alertes actives', v: String(active.length), s: `${critical} urgence / ${warning} attention` },
          { c: 'kb', l: 'Indice confiance', v: alertesIA.length ? `${avgConfidence}%` : '-', s: 'Moyenne des alertes' },
          { c: 'ka', l: 'Alertes traitées', v: String(treated), s: 'Depuis Données' },
          { c: 'kp', l: 'Prédictions', v: String(predictionList.length), s: 'Calcul MTBF' }
        ].map(k => (
          <div key={k.l} className={`kpi ${k.c}`}>
            <div className="kpi-lbl">{k.l}</div>
            <div className="kpi-val">{k.v}</div>
            <div className="kpi-sub">{k.s}</div>
          </div>
        ))}
      </div>

      <div className="tabs" style={{ marginBottom: 16 }}>
        {([
          ['sensors', '📡 Capteurs live'],
          ['alerts', `⚠️ Alertes IoT (${active.length})`],
          ['pred', '🔮 Prédictions'],
          ['perf', '📊 Suivi des alertes']
        ] as const).map(([t, l]) => (
          <button key={t} className={`tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>{l}</button>
        ))}
      </div>

      {tab === 'sensors' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(230px,1fr))', gap: 12 }}>
          {capteurs.map(c => <SCard key={c.idCapteur} c={c} v={live[c.idCapteur] ?? c.valeur} />)}
        </div>
      )}

      {tab === 'alerts' && (
        <div className="flex fc g12">
          {alertesIA.map(a => (
            <div key={a.id} className={`ab ab-${a.niveau}`} style={{ padding: '14px 16px' }}>
              <div style={{ fontSize: 26, flexShrink: 0 }}>{a.niveau === 3 ? '🚨' : a.niveau === 2 ? '⚠️' : 'ℹ️'}</div>
              <div style={{ flex: 1 }}>
                <div className="flex ic g10 fw" style={{ marginBottom: 5 }}>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{a.equipementNom}</span>
                  <span className={`badge ${a.niveau === 3 ? 'badge-danger' : a.niveau === 2 ? 'badge-warning' : 'badge-info'}`}>
                    Niveau {a.niveau} – {a.niveau === 3 ? 'Urgence' : a.niveau === 2 ? 'Attention' : 'Surveillance'}
                  </span>
                  {a.statut === 'treated' && <span className="badge badge-success">✓ Traité</span>}
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--t500)', lineHeight: 1.5, marginBottom: 8 }}>{a.description}</div>
                <div className="flex g16 fw" style={{ fontSize: 12 }}>
                  <span className="tm">🤖 {a.modele}</span>
                  <span className="tm">📊 Confiance : <strong style={{ color: 'var(--t900)' }}>{Math.round(a.scoreConfiance * 100)}%</strong></span>
                  <span className="tm">⏱ {a.delaiPrevu}</span>
                  <span className="tm">🕒 {a.dateDetection}</span>
                </div>
              </div>
              {a.niveau >= 2 && (
                <div className="flex fc g6" style={{ flexShrink: 0 }}>
                  <button
                    className={`btn btn-sm ${a.niveau === 3 ? 'btn-danger' : 'btn-primary'}`}
                    disabled={a.statut !== 'active' || workingId === (a.mongoId ?? '')}
                    onClick={() => handleCreerOT(a)}
                  >
                    {a.statut !== 'active' ? 'OT déjà créé' : workingId === (a.mongoId ?? '') ? 'Action...' : a.niveau === 3 ? 'Créer OT urgent' : 'Créer OT'}
                  </button>
                  {a.statut === 'active' && (
                    <button className="btn btn-secondary btn-sm" disabled={workingId === (a.mongoId ?? '')} onClick={() => handleIgnorer(a)}>
                      Ignorer
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'pred' && (
        <div className="flex fc g14">
          <div className="card">
            <div className="ch"><span className="ct">Estimation de la prochaine panne</span><span className="chip">Calcul automatique</span></div>
            <div className="tw">
              <table className="table">
                <thead>
                  <tr>
                    <th>Équipement</th>
                    <th>Historique</th>
                    <th>MTBF calculé</th>
                    <th>Prochaine panne estimée</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {predictionList.map(r => (
                    <tr key={r.id}>
                      <td>
                        <div className="fw6" style={{ fontSize: 13 }}>{r.eq}</div>
                        <div className="mono tm" style={{ fontSize: 10.5 }}>{r.id}</div>
                      </td>
                      <td>{r.nbPannes} panne(s) enregistrée(s)</td>
                      <td>
                        <strong>{r.predictedDays} jours</strong>
                        <div className="tm" style={{ fontSize: 10.5 }}>
                          MTBF {Math.round(r.mtbf)} h - MTTR {Math.round(r.mttr)} h - Dispo {Math.round(r.disponibilite)}%
                        </div>
                      </td>
                      <td><span className="badge badge-warning">{r.nextFailure}</span></td>
                      <td><button className="btn btn-secondary btn-sm" onClick={() => setTab('alerts')}>Planifier OT</button></td>
                    </tr>
                  ))}
                  {predictionList.length === 0 && <tr><td colSpan={5} className="tm">Aucune donnée de panne suffisante.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'perf' && (
        <div className="g2c" style={{ gap: 16 }}>
          <div className="card">
            <div className="ch"><span className="ct">Performance des modèles IA</span></div>
            <div className="cp flex fc g16">
              {modelStats.map(m => (
                <div key={m.modele} style={{ paddingBottom: 14, borderBottom: '1px solid var(--border-s)' }}>
                  <div className="flex jb ia" style={{ marginBottom: 8 }}>
                    <div>
                      <div className="fw7" style={{ fontSize: 13.5 }}>{m.modele}</div>
                      <div className="tm" style={{ fontSize: 11.5 }}>{m.count} alerte(s)</div>
                    </div>
                    <span className={`badge ${m.critical > 0 ? 'badge-danger' : 'badge-success'}`} style={{ fontSize: 10.5 }}>
                      {m.critical > 0 ? 'Critique' : 'Stable'}
                    </span>
                  </div>
                  <div>
                    <div className="flex jb tsm tm" style={{ marginBottom: 3 }}><span>Confiance moyenne</span><span className="fw7" style={{ color: 'var(--t900)' }}>{m.confidence}%</span></div>
                    <div className="prog"><div className={`pf ${m.confidence >= 90 ? 'pf-g' : m.confidence >= 80 ? 'pf-a' : 'pf-r'}`} style={{ width: `${m.confidence}%` }} /></div>
                  </div>
                </div>
              ))}
              {modelStats.length === 0 && <div className="tm" style={{ fontSize: 12 }}>Aucune alerte IA disponible.</div>}
            </div>
          </div>

          <div className="card">
            <div className="ch"><span className="ct">Alertes IoT traitées</span><span className="chip">{treated}</span></div>
            <div className="cp flex fc g10">
              {alertesIA.filter(item => item.statut === 'treated').map(item => (
                <div key={item.id} className="flex ic g10" style={{ paddingBottom: 10, borderBottom: '1px solid var(--border-s)' }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: item.niveau === 3 ? 'var(--danger)' : item.niveau === 2 ? 'var(--warning)' : 'var(--info)' }} />
                  <div style={{ flex: 1 }}>
                    <div className="fw6" style={{ fontSize: 13 }}>{item.equipementNom}</div>
                    <div className="tm" style={{ fontSize: 11 }}>{item.modele} - Niv. {item.niveau}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="fw6" style={{ fontSize: 12.5 }}>OT créé</div>
                    <div className="tm" style={{ fontSize: 11 }}>{item.dateDetection}</div>
                  </div>
                </div>
              ))}
              {treated === 0 && <div className="tm" style={{ fontSize: 12 }}>Aucune alerte traitée.</div>}
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  )
}