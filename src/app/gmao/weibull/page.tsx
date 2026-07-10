'use client'

import { useEffect, useMemo, useState } from 'react'
import AppLayout from '@/components/AppLayout'
import { type ApiEquipement, type ApiOrdreTravail, type ApiWeibull, type WeibullPayload, gmaoApi } from '@/lib/api'

type FormState = {
  equipement: string
  dureesVieText: string
  ageActuel: string
}

type Errors = Partial<Record<keyof FormState, string>>

const emptyForm: FormState = {
  equipement: '',
  dureesVieText: '',
  ageActuel: '',
}

function parseDurations(value: string) {
  return value
    .split(/[;,\n\s]+/)
    .map(item => Number(item.trim()))
    .filter(value => Number.isFinite(value))
}

function positiveNumber(value: string) {
  const num = Number(value)
  return Number.isFinite(num) && num > 0
}

function validate(form: FormState) {
  const errors: Errors = {}
  const durations = parseDurations(form.dureesVieText)
  if (!form.equipement) errors.equipement = 'Équipement obligatoire'
  if (!durations.length || durations.some(value => value <= 0)) errors.dureesVieText = 'Saisir des durées positives'
  if (!positiveNumber(form.ageActuel)) errors.ageActuel = 'Âge actuel obligatoire en heures'
  return errors
}

function equipementName(item: ApiWeibull) {
  if (!item.equipement || typeof item.equipement === 'string') return '-'
  return item.equipement.nom ?? item.equipement.idEquipement ?? '-'
}

function dateShort(value?: string) {
  return value ? value.slice(0, 10) : '-'
}

function parseDate(value?: string) {
  if (!value) return null
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

function hoursBetween(start: Date, end: Date) {
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 36e5))
}

function recommendationClass(text: string) {
  if (text.includes('urgent')) return 'badge-danger'
  if (text.includes('Planifier')) return 'badge-warning'
  return 'badge-success'
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div className="ir">
      <label className="irl">{label}{required ? ' *' : ''}</label>
      <div className="mt6">{children}</div>
      {error && <div style={{fontSize:11,color:'var(--danger)',marginTop:3}}>{error}</div>}
    </div>
  )
}

function WeibullCurve({ beta, eta }: { beta: number; eta: number }) {
  const safeBeta = beta > 0 ? beta : 1
  const safeEta = eta > 0 ? eta : 1
  const maxT = Math.max(safeEta * 2, 1)
  const points = Array.from({ length: 40 }, (_, index) => {
    const t = (index / 39) * maxT
    const probability = 1 - Math.exp(-Math.pow(t / safeEta, safeBeta))
    const x = 30 + (t / maxT) * 300
    const y = 160 - probability * 130
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')

  return (
    <svg viewBox="0 0 360 190" style={{width:'100%',height:220,display:'block'}} role="img" aria-label="Courbe Weibull">
      <line x1="30" y1="160" x2="340" y2="160" stroke="var(--border)" strokeWidth="2" />
      <line x1="30" y1="20" x2="30" y2="160" stroke="var(--border)" strokeWidth="2" />
      <polyline points={points} fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />
      <text x="170" y="185" textAnchor="middle" fontSize="11" fill="var(--t500)">Temps</text>
      <text x="8" y="88" transform="rotate(-90 8 88)" textAnchor="middle" fontSize="11" fill="var(--t500)">Probabilité de panne</text>
      <text x="32" y="174" fontSize="10" fill="var(--t400)">0</text>
      <text x="312" y="174" fontSize="10" fill="var(--t400)">{Math.round(maxT)} h</text>
      <text x="4" y="28" fontSize="10" fill="var(--t400)">100%</text>
    </svg>
  )
}

export default function WeibullPage() {
  const [items, setItems] = useState<ApiWeibull[]>([])
  const [equipements, setEquipements] = useState<ApiEquipement[]>([])
  const [ordresTravail, setOrdresTravail] = useState<ApiOrdreTravail[]>([])
  const [form, setForm] = useState<FormState>(emptyForm)
  const [result, setResult] = useState<ApiWeibull | null>(null)
  const [saving, setSaving] = useState(false)
  const [autoLoading, setAutoLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [autoSource, setAutoSource] = useState('')

  const errors = useMemo(() => validate(form), [form])
  const invalid = Object.keys(errors).length > 0

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    setError('')
    try {
      const [analyses, machines, ots] = await Promise.all([
        gmaoApi.getWeibullAnalyses(),
        gmaoApi.getEquipements({ limit: 100 }),
        gmaoApi.getOrdresTravail(),
      ])
      setItems(analyses)
      setEquipements(machines.data)
      setOrdresTravail(ots)
      setResult(analyses[0] ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chargement impossible')
    }
  }

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm(current => ({ ...current, [key]: value }))
  }

  function uniqueOts(ots: ApiOrdreTravail[]) {
    const seen = new Set<string>()
    return ots.filter(ot => {
      const key = ot.mongoId ?? ot.idOT
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }

  function buildAutomaticForm(equipementId: string, machines = equipements, ots = ordresTravail, kpiMtbf?: number) {
    if (!equipementId) return { formPatch: emptyForm, message: '' }
    const selected = machines.find(eq => eq.mongoId === equipementId || eq.idEquipement === equipementId)
    if (!selected) return { formPatch: { equipement: equipementId }, message: '' }

    const matchingOts = uniqueOts(ots).filter(ot =>
      ot.equipementId === selected.mongoId ||
      ot.equipementId === selected.idEquipement ||
      ot.equipementNom === selected.nom
    )
    const closedOts = matchingOts.filter(ot => ot.statut === 'closed')
    const correctiveClosedOts = closedOts.filter(ot => ot.typeOT === 'corrective')
    const sourceOts = correctiveClosedOts.length ? correctiveClosedOts : closedOts
    const failureDates = matchingOts
      .filter(ot => sourceOts.includes(ot))
      .map(ot => parseDate(ot.dateCloture || ot.datePlanifiee || ot.dateCreation))
      .filter((date): date is Date => Boolean(date))
      .sort((a, b) => a.getTime() - b.getTime())

    const installationDate = parseDate(selected.dateInstallation)
    const durations: number[] = []
    if (installationDate && failureDates[0] && failureDates[0] > installationDate) {
      durations.push(hoursBetween(installationDate, failureDates[0]))
    }
    for (let index = 1; index < failureDates.length; index += 1) {
      durations.push(hoursBetween(failureDates[index - 1], failureDates[index]))
    }
    const mtbfFallback = Math.round(kpiMtbf || selected.mtbf || 0)
    const usedMtbfFallback = durations.length < 2 && mtbfFallback > 0
    while (durations.length < 2 && mtbfFallback > 0) durations.push(mtbfFallback)

    const today = new Date()
    const ageStart = failureDates[failureDates.length - 1] ?? installationDate
    const ageActuel = ageStart ? hoursBetween(ageStart, today) : Math.max(1, mtbfFallback || 1)
    const message = usedMtbfFallback
      ? ''
      : durations.length
        ? `${durations.length} durée(s) calculée(s) depuis les OT ${correctiveClosedOts.length ? 'correctifs ' : ''}clôturés.`
      : "Aucun historique suffisant trouvé pour cet équipement."

    return {
      formPatch: {
        equipement: equipementId,
        dureesVieText: durations.join('\n'),
        ageActuel: String(ageActuel),
      },
      message,
    }
  }

  async function selectEquipement(equipementId: string) {
    const firstAuto = buildAutomaticForm(equipementId)
    setForm(current => ({ ...current, ...firstAuto.formPatch }))
    setAutoSource(firstAuto.message)
    if (!equipementId) return

    const selected = equipements.find(eq => eq.mongoId === equipementId || eq.idEquipement === equipementId)
    const targetId = selected?.mongoId || selected?.idEquipement || equipementId
    setAutoLoading(true)
    setError('')
    try {
      const [historique, kpi] = await Promise.all([
        gmaoApi.getEquipementHistorique(targetId),
        gmaoApi.getEquipementKPI(targetId),
      ])
      const mergedOts = uniqueOts([...ordresTravail, ...historique.data])
      setOrdresTravail(mergedOts)
      const auto = buildAutomaticForm(equipementId, equipements, mergedOts, kpi.mtbf)
      setForm(current => ({ ...current, ...auto.formPatch }))
      setAutoSource(auto.message)
    } catch (err) {
      setAutoSource(firstAuto.message || "Remplissage automatique indisponible pour cet équipement.")
    } finally {
      setAutoLoading(false)
    }
  }

  async function submit() {
    if (invalid) return
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const payload: WeibullPayload = {
        equipement: form.equipement,
        dureesVie: parseDurations(form.dureesVieText),
        ageActuel: Number(form.ageActuel),
      }
      const created = await gmaoApi.createWeibullAnalysis(payload)
      setResult(created)
      setForm(emptyForm)
      setAutoSource('')
      setSuccess('Analyse Weibull créée.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible')
    } finally {
      setSaving(false)
    }
  }

  async function remove(item: ApiWeibull) {
    if (!window.confirm('Supprimer cette analyse Weibull ?')) return
    setError('')
    setSuccess('')
    try {
      await gmaoApi.deleteWeibullAnalysis(item._id)
      setSuccess('Analyse Weibull supprimée.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible')
    }
  }

  return (
    <AppLayout>
      <div className="ph flex jb ic g12 fw">
        <div>
          <h1>Analyse Weibull</h1>
          <p>Durée de vie, probabilité de panne et remplacement préventif.</p>
        </div>
        <button className="btn btn-secondary" onClick={loadData}>Actualiser</button>
      </div>

      {error && <div className="ab ab-3" style={{marginBottom:14}}>{error}</div>}
      {success && <div className="ab ab-1" style={{marginBottom:14}}>{success}</div>}

      <div className="g2c" style={{alignItems:'start', marginBottom:18}}>
        <div className="card">
          <div className="ch"><span className="ct">Nouvelle analyse</span></div>
          <div className="cp flex fc g12">
            <Field label="Équipement" required error={errors.equipement}>
              <select className="input" value={form.equipement} onChange={e=>{ void selectEquipement(e.target.value) }}>
                <option value="">Sélectionner</option>
                {equipements.map(eq=><option key={eq.mongoId ?? eq.idEquipement} value={eq.mongoId ?? eq.idEquipement}>{eq.nom} - {eq.idEquipement}</option>)}
              </select>
            </Field>
            <Field label="Durées de vie historiques (heures)" required error={errors.dureesVieText}>
              <textarea className="input" rows={3} value={form.dureesVieText} onChange={e=>update('dureesVieText', e.target.value)} />
            </Field>
            {(autoSource || autoLoading) && <div className="ab ab-1" style={{padding:'8px 10px'}}>{autoLoading ? 'Calcul automatique depuis les OT...' : autoSource}</div>}
            <Field label="Âge actuel depuis la dernière panne (heures)" required error={errors.ageActuel}><input className="input" type="number" min={1} value={form.ageActuel} onChange={e=>update('ageActuel', e.target.value)} /></Field>
            <div className="flex je g8">
              <button className="btn btn-secondary" onClick={()=>{ setForm(emptyForm); setAutoSource('') }}>Annuler</button>
              <button className="btn btn-primary" disabled={invalid || saving} onClick={submit}>{saving ? 'Calcul...' : 'Enregistrer analyse'}</button>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="ch"><span className="ct">Résultat</span></div>
          <div className="cp">
            {result ? (
              <div className="flex fc g12">
                <div className="g2c">
                  <div className="sb"><div className="sbl">Probabilité de panne</div><div className="sbv">{result.probabilitePanne}%</div></div>
                  <div className="sb"><div className="sbl">Fiabilité restante</div><div className="sbv">{result.fiabiliteRestante}%</div></div>
                  <div className="sb"><div className="sbl">Taux de défaillance</div><div className="sbv">{result.tauxDefaillance}</div></div>
                  <div className="sb"><div className="sbl">MTBF</div><div className="sbv">{result.mtbf} h</div></div>
                </div>
                <span className={`badge ${recommendationClass(result.recommandation)}`} style={{alignSelf:'flex-start'}}>{result.recommandation}</span>
                <WeibullCurve beta={result.beta} eta={result.eta} />
              </div>
            ) : (
              <div className="ts2">Aucune analyse sélectionnée.</div>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="ch"><span className="ct">Analyses Weibull</span><span className="chip">{items.length} résultat(s)</span></div>
        <div className="tw">
          <table className="table">
            <thead><tr><th>Équipement</th><th>Âge actuel</th><th>Probabilité</th><th>Fiabilité</th><th>Recommandation</th><th>Date</th><th>Actions</th></tr></thead>
            <tbody>
              {items.map(item=>(
                <tr key={item._id}>
                  <td>{equipementName(item)}</td>
                  <td>{item.ageActuel} h</td>
                  <td>{item.probabilitePanne}%</td>
                  <td>{item.fiabiliteRestante}%</td>
                  <td><span className={`badge ${recommendationClass(item.recommandation)}`}>{item.recommandation}</span></td>
                  <td>{dateShort(item.createdAt)}</td>
                  <td><div className="flex g6"><button className="btn btn-secondary btn-xs" onClick={()=>setResult(item)}>Voir</button><button className="btn btn-danger btn-xs" onClick={()=>remove(item)}>Supprimer</button></div></td>
                </tr>
              ))}
              {!items.length && <tr><td colSpan={7} className="ts2">Aucune analyse Weibull créée.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  )
}