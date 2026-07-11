'use client'

import { type ReactNode, useEffect, useState } from 'react'
import AppLayout from '@/components/AppLayout'
import { type ApiEquipement, type ApiGmaoAvancee, type ApiPieceDetachee, type ApiPlanPreventif, gmaoApi } from '@/lib/api'

type Tab = 'preventif' | 'analyse' | 'conformite'

type PlanForm = {
  nom: string
  equipement: string
  frequenceJours: number
  frequenceLabel: string
  dateProchaine: string
  derniereMaintenance: string
  dureeEstimeeMin: number
  compliancePct: number
  description: string
  operationDescription: string
  operationDureeMin: number
  operationCompetence: string
  pieceRequise: string
  quantitePiece: number
}

const emptyData: ApiGmaoAvancee = {
  analyses: [],
  conformites: [],
  plansPreventifs: [],
  stats: { analysesOuvertes: 0, conformitesExpirees: 0, conformitesProches: 0 },
}

function dateShort(value?: string) {
  return value ? value.slice(0, 10) : '-'
}

function optionalText(value: string) {
  const trimmed = value.trim()
  return trimmed || undefined
}

const emptyPlan: PlanForm = {
  nom: '',
  equipement: '',
  frequenceJours: 30,
  frequenceLabel: 'Mensuelle',
  dateProchaine: new Date().toISOString().slice(0, 10),
  derniereMaintenance: '',
  dureeEstimeeMin: 120,
  compliancePct: 100,
  description: '',
  operationDescription: '',
  operationDureeMin: 30,
  operationCompetence: '',
  pieceRequise: '',
  quantitePiece: 1,
}

type FmeaScore = number | ''

type FmeaForm = {
  titre: string
  equipement: string
  composant: string
  fonction: string
  modeDefaillance: string
  effet: string
  cause: string
  gravite: FmeaScore
  occurrence: FmeaScore
  detection: FmeaScore
  actionRecommandee: string
  responsable: string
  statutFmea: string
  dateAnalyse: string
  dateEcheance: string
  commentaire: string
}

const emptyAnalyse: FmeaForm = {
  titre: '',
  equipement: '',
  composant: '',
  fonction: '',
  modeDefaillance: '',
  effet: '',
  cause: '',
  gravite: '',
  occurrence: '',
  detection: '',
  actionRecommandee: '',
  responsable: '',
  statutFmea: 'Brouillon',
  dateAnalyse: new Date().toISOString().slice(0, 10),
  dateEcheance: new Date().toISOString().slice(0, 10),
  commentaire: '',
}

function isFmeaScore(value: FmeaScore) {
  const score = Number(value)
  return Number.isInteger(score) && score >= 1 && score <= 10
}

function toFmeaScore(value: FmeaScore) {
  return Number(value)
}

function fmeaRpn(form: FmeaForm) {
  if (!isFmeaScore(form.gravite) || !isFmeaScore(form.occurrence) || !isFmeaScore(form.detection)) return 0
  return toFmeaScore(form.gravite) * toFmeaScore(form.occurrence) * toFmeaScore(form.detection)
}

function FormField({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return (
    <div className="ir">
      <label className="irl">
        {label}{required ? ' *' : ''}
      </label>
      <div className="mt6">{children}</div>
    </div>
  )
}

export default function GmaoAvanceePage() {
  const [tab, setTab] = useState<Tab>('preventif')
  const [data, setData] = useState<ApiGmaoAvancee>(emptyData)
  const [equipements, setEquipements] = useState<ApiEquipement[]>([])
  const [pieces, setPieces] = useState<ApiPieceDetachee[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [plan, setPlan] = useState<PlanForm>(emptyPlan)
  const [editingPlanId, setEditingPlanId] = useState('')
  const [menuPlanId, setMenuPlanId] = useState('')
  
  const [analyse, setAnalyse] = useState<FmeaForm>(emptyAnalyse)
  const [editingAnalyseId, setEditingAnalyseId] = useState('')
  
  const [conformite, setConformite] = useState({
    typeControle: '',
    equipement: '',
    organisme: '',
    dateDerniere: '',
    dateEcheance: '',
    periodiciteMois: 12,
    statut: 'valid',
    document: '',
    observations: '',
  })
  
  const planValid = Boolean(plan.nom.trim() && plan.equipement && plan.frequenceJours > 0 && plan.dateProchaine && plan.dureeEstimeeMin > 0)
  const analyseValid = Boolean(analyse.titre.trim() && analyse.equipement && analyse.composant.trim() && analyse.fonction.trim() && analyse.modeDefaillance.trim() && analyse.effet.trim() && analyse.cause.trim() && isFmeaScore(analyse.gravite) && isFmeaScore(analyse.occurrence) && isFmeaScore(analyse.detection) && analyse.actionRecommandee.trim() && analyse.responsable.trim() && analyse.dateAnalyse && analyse.dateEcheance && analyse.dateEcheance >= analyse.dateAnalyse)

  useEffect(() => {
    function applyTab() {
      const fromPath = window.location.pathname.split('/').filter(Boolean).pop()
      const requested = fromPath === 'gmao-avancee'
        ? new URLSearchParams(window.location.search).get('tab')
        : fromPath
      if (requested === 'preventif' || requested === 'analyse' || requested === 'conformite') {
        setTab(requested)
      }
    }

    applyTab()
    window.addEventListener('popstate', applyTab)
    return () => { window.removeEventListener('popstate', applyTab) }
  }, [])

  async function loadData() {
    const [advanced, machinesRes, piecesRes] = await Promise.all([
      gmaoApi.getGmaoAvancee(),
      gmaoApi.getEquipements({ limit: 100 }),
      gmaoApi.getPieces(),
    ])
    setData(advanced)
    setEquipements(machinesRes.data)
    setPieces(piecesRes)
  }

  useEffect(() => {
    let mounted = true
    Promise.all([
      gmaoApi.getGmaoAvancee(), 
      gmaoApi.getEquipements({ limit: 100 }),
      gmaoApi.getPieces(),
    ])
      .then(([advanced, machinesRes, piecesRes]) => {
        if (!mounted) return
        setData(advanced)
        setEquipements(machinesRes.data)
        setPieces(piecesRes)
      })
      .catch(err => {
        if (mounted) setError(err instanceof Error ? err.message : 'Chargement impossible des modules avancés')
      })
    return () => { mounted = false }
  }, [])

  async function runCreate(action: () => Promise<unknown>, message: string) {
    setError('')
    setSuccess('')
    setSaving(true)
    try {
      await action()
      await loadData()
      setSuccess(message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Opération impossible')
    } finally {
      setSaving(false)
    }
  }

  function equipementOptions() {
    return (
      <>
        <option value="">Sélectionner un équipement</option>
        {equipements.map(eq => (
          <option key={eq.idEquipement} value={eq.mongoId ?? eq.idEquipement}>
            {eq.nom} - {eq.idEquipement}
          </option>
        ))}
      </>
    )
  }

  function pieceOptions() {
    return (
      <>
        <option value="">Aucune pièce</option>
        {pieces.map(piece => (
          <option key={piece.mongoId ?? piece.idPiece} value={piece.mongoId ?? piece.idPiece}>
            {piece.nomPiece} - {piece.reference}
          </option>
        ))}
      </>
    )
  }

  function refValue(ref?: { _id?: string; id?: string } | string) {
    if (!ref) return ''
    if (typeof ref === 'string') return ref
    return ref._id ?? ref.id ?? ''
  }

  function handleEditPlan(item: ApiPlanPreventif) {
    const operation = item.operations?.[0]
    const pieceRequise = item.piecesRequises?.[0]
    setMenuPlanId('')
    setEditingPlanId(item._id)
    setPlan({
      nom: item.nom ?? '',
      equipement: item.equipement?._id ?? item.equipement?.id ?? '',
      frequenceJours: item.frequenceJours ?? 30,
      frequenceLabel: item.frequenceLabel ?? '',
      dateProchaine: dateShort(item.dateProchaine) === '-' ? new Date().toISOString().slice(0, 10) : dateShort(item.dateProchaine),
      derniereMaintenance: dateShort(item.derniereMaintenance) === '-' ? '' : dateShort(item.derniereMaintenance),
      dureeEstimeeMin: item.dureeEstimeeMin ?? 120,
      compliancePct: item.compliancePct ?? 100,
      description: item.description ?? '',
      operationDescription: operation?.description ?? '',
      operationDureeMin: operation?.dureeMin ?? 30,
      operationCompetence: operation?.competence ?? '',
      pieceRequise: refValue(pieceRequise?.piece),
      quantitePiece: pieceRequise?.quantite ?? 1,
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleSavePlan() {
    if (!planValid) {
      setError('Veuillez compléter les champs obligatoires du plan préventif.')
      return
    }
    const payload = {
      nom: plan.nom.trim(),
      equipement: plan.equipement,
      frequenceJours: Number(plan.frequenceJours),
      frequenceLabel: optionalText(plan.frequenceLabel),
      dateProchaine: plan.dateProchaine,
      derniereMaintenance: plan.derniereMaintenance || undefined,
      dureeEstimeeMin: Number(plan.dureeEstimeeMin),
      compliancePct: Number(plan.compliancePct) || 100,
      description: optionalText(plan.description),
      operations: plan.operationDescription.trim() ? [{
        ordre: 1,
        description: plan.operationDescription.trim(),
        dureeMin: Number(plan.operationDureeMin) || 0,
        competence: optionalText(plan.operationCompetence),
      }] : [],
      piecesRequises: plan.pieceRequise ? [{
        piece: plan.pieceRequise,
        quantite: Number(plan.quantitePiece) || 1,
      }] : [],
    }
    const action = editingPlanId ? () => gmaoApi.updatePlanPreventif(editingPlanId, payload) : () => gmaoApi.createPlanPreventif(payload)
    await runCreate(action, editingPlanId ? 'Plan préventif modifié.' : 'Plan préventif créé.')
    setPlan(emptyPlan)
    setEditingPlanId('')
  }

  async function handleDeletePlan(item: ApiPlanPreventif) {
    setMenuPlanId('')
    if (!window.confirm(`Supprimer le plan ${item.nom ?? item.idPlan ?? ''} ?`)) return
    await runCreate(() => gmaoApi.deletePlanPreventif(item._id), 'Plan préventif supprimé.')
    if (editingPlanId === item._id) {
      setEditingPlanId('')
      setPlan(emptyPlan)
    }
  }

  async function handleGeneratePlanOT(item: ApiPlanPreventif) {
    setMenuPlanId('')
    await runCreate(() => gmaoApi.genererOTPreventif(item._id), 'Ordre de travail préventif généré.')
  }

  async function handleCreateAnalyse() {
    if (!analyseValid) {
      setError('Veuillez compléter tous les champs FMEA obligatoires.')
      return
    }
    const payload = {
      ...analyse,
      gravite: toFmeaScore(analyse.gravite),
      occurrence: toFmeaScore(analyse.occurrence),
      detection: toFmeaScore(analyse.detection),
    }
    const action = editingAnalyseId ? () => gmaoApi.updateAnalysePanne(editingAnalyseId, payload) : () => gmaoApi.createAnalysePanne(payload)
    await runCreate(action, editingAnalyseId ? 'Analyse FMEA modifiée.' : 'Analyse FMEA ajoutée.')
    setAnalyse(emptyAnalyse)
    setEditingAnalyseId('')
  }

  function handleEditAnalyse(item: ApiGmaoAvancee['analyses'][number]) {
    setEditingAnalyseId(item._id)
    setAnalyse({
      titre: item.titre ?? '',
      equipement: typeof item.equipement === 'object' ? item.equipement?._id ?? item.equipement?.id ?? '' : '',
      composant: item.composant ?? '',
      fonction: item.fonction ?? '',
      modeDefaillance: item.modeDefaillance ?? '',
      effet: item.effet ?? '',
      cause: item.cause ?? item.causeRacine ?? '',
      gravite: item.gravite ?? '',
      occurrence: item.occurrence ?? '',
      detection: item.detection ?? '',
      actionRecommandee: item.actionRecommandee ?? item.actions ?? '',
      responsable: item.responsable ?? '',
      statutFmea: item.statutFmea ?? 'Brouillon',
      dateAnalyse: dateShort(item.dateAnalyse) === '-' ? new Date().toISOString().slice(0, 10) : dateShort(item.dateAnalyse),
      dateEcheance: dateShort(item.dateEcheance) === '-' ? new Date().toISOString().slice(0, 10) : dateShort(item.dateEcheance),
      commentaire: item.commentaire ?? '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleDeleteAnalyse(item: ApiGmaoAvancee['analyses'][number]) {
    if (!window.confirm(`Supprimer l'analyse FMEA ${item.titre} ?`)) return
    await runCreate(() => gmaoApi.deleteAnalysePanne(item._id), 'Analyse FMEA supprimée.')
  }

  async function handleCreateConformite() {
    if (!conformite.typeControle.trim() || !conformite.equipement || !conformite.dateEcheance) {
      setError('Veuillez remplir les champs obligatoires (Type, Équipement, Échéance).')
      return
    }
    await runCreate(() => gmaoApi.createConformite({
      ...conformite,
      periodiciteMois: Number(conformite.periodiciteMois) || 12,
      dateDerniere: conformite.dateDerniere || undefined,
    }), 'Contrôle réglementaire ajouté.')
    setConformite({ typeControle: '', equipement: '', organisme: '', dateDerniere: '', dateEcheance: '', periodiciteMois: 12, statut: 'valid', document: '', observations: '' })
  }

  async function handleDeleteConformite(item: ApiGmaoAvancee['conformites'][number]) {
    if (!window.confirm(`Supprimer le contrôle ${item.typeControle} ?`)) return
    await runCreate(() => gmaoApi.deleteConformite(item._id), 'Contrôle réglementaire supprimé.')
  }

  return (
    <AppLayout>
      {error && <div className="ab ab-3" style={{ marginBottom: 14, padding: '10px 14px' }}>{error}</div>}
      {success && <div className="ab ab-1" style={{ marginBottom: 14, padding: '10px 14px' }}>{success}</div>}

      {tab === 'preventif' && (
        <div className="flex fc g16">
          <div className="card">
            <div className="ch"><span className="ct">{editingPlanId ? 'Modifier plan préventif' : 'Nouveau plan préventif'}</span></div>
            <div className="cp flex fc g10">
              <div className="g3c">
                <FormField label="Nom du plan" required>
                  <input className="input" value={plan.nom} onChange={e => setPlan(v => ({ ...v, nom: e.target.value }))} />
                </FormField>
                <FormField label="Équipement" required>
                  <select className="input" value={plan.equipement} onChange={e => setPlan(v => ({ ...v, equipement: e.target.value }))}>{equipementOptions()}</select>
                </FormField>
                <FormField label="Fréquence jours" required>
                  <input className="input" type="number" min={1} value={plan.frequenceJours} onChange={e => setPlan(v => ({ ...v, frequenceJours: Number(e.target.value) }))} />
                </FormField>
                <FormField label="Libellé fréquence">
                  <input className="input" value={plan.frequenceLabel} onChange={e => setPlan(v => ({ ...v, frequenceLabel: e.target.value }))} />
                </FormField>
                <FormField label="Prochaine date" required>
                  <input className="input" type="date" value={plan.dateProchaine} onChange={e => setPlan(v => ({ ...v, dateProchaine: e.target.value }))} />
                </FormField>
                <FormField label="Durée estimée (minutes)" required>
                  <input className="input" type="number" min={1} value={plan.dureeEstimeeMin} onChange={e => setPlan(v => ({ ...v, dureeEstimeeMin: Number(e.target.value) }))} />
                </FormField>
                <FormField label="Dernière maintenance">
                  <input className="input" type="date" value={plan.derniereMaintenance} onChange={e => setPlan(v => ({ ...v, derniereMaintenance: e.target.value }))} />
                </FormField>
                <FormField label="Compliance %">
                  <input className="input" type="number" min={0} max={100} value={plan.compliancePct} onChange={e => setPlan(v => ({ ...v, compliancePct: Number(e.target.value) }))} />
                </FormField>
              </div>
              <FormField label="Description">
                <textarea className="input" value={plan.description} onChange={e => setPlan(v => ({ ...v, description: e.target.value }))} />
              </FormField>
              <div className="g3c" style={{ gap: 10 }}>
                <FormField label="Opération">
                  <input className="input" value={plan.operationDescription} onChange={e => setPlan(v => ({ ...v, operationDescription: e.target.value }))} />
                </FormField>
                <FormField label="Durée opération min">
                  <input className="input" type="number" min={0} value={plan.operationDureeMin} onChange={e => setPlan(v => ({ ...v, operationDureeMin: Number(e.target.value) }))} />
                </FormField>
                <FormField label="Compétence">
                  <input className="input" value={plan.operationCompetence} onChange={e => setPlan(v => ({ ...v, operationCompetence: e.target.value }))} />
                </FormField>
              </div>
              <div className="g2c" style={{ gap: 10 }}>
                <FormField label="Pièce requise">
                  <select className="input" value={plan.pieceRequise} onChange={e => setPlan(v => ({ ...v, pieceRequise: e.target.value }))}>{pieceOptions()}</select>
                </FormField>
                <FormField label="Quantité pièce">
                  <input className="input" type="number" min={1} value={plan.quantitePiece} onChange={e => setPlan(v => ({ ...v, quantitePiece: Number(e.target.value) }))} />
                </FormField>
              </div>
              <div className="flex g8">
                <button className="btn btn-primary" disabled={saving || !planValid} onClick={handleSavePlan}>
                  {saving ? 'Enregistrement...' : editingPlanId ? 'Enregistrer modification' : 'Créer plan'}
                </button>
                {editingPlanId && (
                  <button className="btn btn-secondary" disabled={saving} onClick={() => { setEditingPlanId(''); setPlan(emptyPlan) }}>
                    Annuler
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="ch"><span className="ct">Plans préventifs</span><span className="chip">{data.plansPreventifs.length}</span></div>
            <div className="tw">
              <table className="table">
                <thead>
                  <tr>
                    <th>Plan</th>
                    <th>Équipement</th>
                    <th>Fréquence</th>
                    <th>Prochaine date</th>
                    <th>Durée</th>
                    <th>Opération</th>
                    <th>Pièce requise</th>
                    <th>Compliance</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.plansPreventifs.map(item => (
                    <tr key={item._id}>
                      <td><div className="fw6">{item.nom ?? item.idPlan}</div><div className="ts2">{item.idPlan ?? '-'}</div></td>
                      <td>{item.equipement?.nom ?? '-'}</td>
                      <td><div>{item.frequenceJours ?? '-'} jours</div><div className="ts2">{item.frequenceLabel ?? '-'}</div></td>
                      <td>{dateShort(item.dateProchaine)}</td>
                      <td>{item.dureeEstimeeMin ?? '-'} min</td>
                      <td>{item.operations?.[0]?.description ?? '-'}</td>
                      <td>{typeof item.piecesRequises?.[0]?.piece === 'object' ? item.piecesRequises?.[0]?.piece?.nom ?? '-' : '-'}</td>
                      <td><span className="badge badge-info">{item.compliancePct ?? 0}%</span></td>
                      <td>
                        <div style={{ position: 'relative' }}>
                          <button
                            className="btn btn-ghost btn-icon btn-sm"
                            aria-label="Options plan préventif"
                            disabled={saving}
                            onClick={() => setMenuPlanId(current => current === item._id ? '' : item._id)}
                          >
                            ...
                          </button>
                          {menuPlanId === item._id && (
                            <div className="card" style={{ position: 'absolute', right: 0, top: 30, width: 150, zIndex: 30, padding: 4, boxShadow: 'var(--sh-lg)' }}>
                              <button className="nav-a" style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left' }} onClick={() => handleEditPlan(item)}>
                                Modifier
                              </button>
                              <button className="nav-a" style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left' }} onClick={() => handleGeneratePlanOT(item)}>
                                Générer OT
                              </button>
                              <button className="nav-a" style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left', color: 'var(--danger)' }} onClick={() => handleDeletePlan(item)}>
                                Supprimer
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!data.plansPreventifs.length && (
                    <tr>
                      <td colSpan={9} className="ts2">Aucun plan préventif trouvé.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'analyse' && (
        <div className="flex fc g16">
          <div className="card">
            <div className="ch"><span className="ct">{editingAnalyseId ? 'Modifier FMEA' : 'Nouvelle analyse FMEA'}</span></div>
            <div className="cp flex fc g10">
              <div className="g3c">
                <FormField label="Titre" required><input className="input" value={analyse.titre} onChange={e => setAnalyse(v => ({ ...v, titre: e.target.value }))} /></FormField>
                <FormField label="Équipement" required><select className="input" value={analyse.equipement} onChange={e => setAnalyse(v => ({ ...v, equipement: e.target.value }))}>{equipementOptions()}</select></FormField>
                <FormField label="Composant" required><input className="input" value={analyse.composant} onChange={e => setAnalyse(v => ({ ...v, composant: e.target.value }))} /></FormField>
                <FormField label="Fonction" required><input className="input" value={analyse.fonction} onChange={e => setAnalyse(v => ({ ...v, fonction: e.target.value }))} /></FormField>
                <FormField label="Mode de défaillance" required><input className="input" value={analyse.modeDefaillance} onChange={e => setAnalyse(v => ({ ...v, modeDefaillance: e.target.value }))} /></FormField>
                <FormField label="Gravité (1-10)" required><input className="input" type="number" min={1} max={10} value={analyse.gravite} onChange={e => setAnalyse(v => ({ ...v, gravite: e.target.value === '' ? '' : Number(e.target.value) }))} /></FormField>
                <FormField label="Occurrence (1-10)" required><input className="input" type="number" min={1} max={10} value={analyse.occurrence} onChange={e => setAnalyse(v => ({ ...v, occurrence: e.target.value === '' ? '' : Number(e.target.value) }))} /></FormField>
                <FormField label="Détection (1-10)" required><input className="input" type="number" min={1} max={10} value={analyse.detection} onChange={e => setAnalyse(v => ({ ...v, detection: e.target.value === '' ? '' : Number(e.target.value) }))} /></FormField>
                <FormField label="Statut" required><select className="input" value={analyse.statutFmea} onChange={e => setAnalyse(v => ({ ...v, statutFmea: e.target.value }))}><option value="Brouillon">Brouillon</option><option value="Validee">Validée</option><option value="En action">En action</option><option value="Cloturee">Clôturée</option></select></FormField>
                <FormField label="Responsable" required><input className="input" value={analyse.responsable} onChange={e => setAnalyse(v => ({ ...v, responsable: e.target.value }))} /></FormField>
                <FormField label="Date d'analyse" required><input className="input" type="date" value={analyse.dateAnalyse} onChange={e => setAnalyse(v => ({ ...v, dateAnalyse: e.target.value }))} /></FormField>
                <FormField label="Date échéance" required><input className="input" type="date" value={analyse.dateEcheance} onChange={e => setAnalyse(v => ({ ...v, dateEcheance: e.target.value }))} /></FormField>
              </div>
              <div className="g2c">
                <FormField label="Effet" required><textarea className="input" value={analyse.effet} onChange={e => setAnalyse(v => ({ ...v, effet: e.target.value }))} /></FormField>
                <FormField label="Cause" required><textarea className="input" value={analyse.cause} onChange={e => setAnalyse(v => ({ ...v, cause: e.target.value }))} /></FormField>
              </div>
              <FormField label="Action recommandée" required><textarea className="input" value={analyse.actionRecommandee} onChange={e => setAnalyse(v => ({ ...v, actionRecommandee: e.target.value }))} /></FormField>
              <FormField label="Commentaire"><textarea className="input" value={analyse.commentaire} onChange={e => setAnalyse(v => ({ ...v, commentaire: e.target.value }))} /></FormField>
              <div className="ts2">RPN calculé : {fmeaRpn(analyse) || '-'}</div>
              <div className="flex je g8"><button className="btn btn-secondary" onClick={() => { setAnalyse(emptyAnalyse); setEditingAnalyseId('') }}>Annuler</button><button className="btn btn-primary" disabled={saving || !analyseValid} onClick={handleCreateAnalyse}>{saving ? 'Enregistrement...' : editingAnalyseId ? 'Modifier FMEA' : 'Enregistrer FMEA'}</button></div>
            </div>
          </div>

          <div className="card">
            <div className="ch"><span className="ct">Analyses FMEA</span><span className="chip">{data.analyses.length} résultat(s)</span></div>
            <div className="tw">
              <table className="table">
                <thead><tr><th>Équipement</th><th>Composant</th><th>Mode</th><th>Effet</th><th>Cause</th><th>RPN</th><th>Statut</th><th>Responsable</th><th>Échéance</th><th>Actions</th></tr></thead>
                <tbody>
                  {data.analyses.map(item => (
                    <tr key={item._id}>
                      <td>{item.equipement?.nom ?? item.equipementNom ?? '-'}</td>
                      <td>{item.composant ?? '-'}</td>
                      <td>{item.modeDefaillance ?? item.titre}</td>
                      <td>{item.effet ?? '-'}</td>
                      <td>{item.cause ?? item.causeRacine ?? '-'}</td>
                      <td><span className="badge badge-info">{item.rpn ?? '-'}</span><div className="ts2">{item.niveauRisque ?? '-'}</div></td>
                      <td><span className="badge badge-muted">{item.statutFmea ?? item.statut}</span></td>
                      <td>{item.responsable ?? '-'}</td>
                      <td>{dateShort(item.dateEcheance)}</td>
                      <td><div className="flex g6"><button className="btn btn-secondary btn-xs" onClick={() => handleEditAnalyse(item)}>Modifier</button><button className="btn btn-danger btn-xs" onClick={() => handleDeleteAnalyse(item)}>Supprimer</button></div></td>
                    </tr>
                  ))}
                  {!data.analyses.length && <tr><td colSpan={10} className="ts2">Aucune analyse FMEA créée.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'conformite' && (
        <div className="g2c" style={{ gap: 16 }}>
          <div className="card">
            <div className="ch"><span className="ct">Nouveau contrôle réglementaire</span></div>
            <div className="cp flex fc g10">
              <FormField label="Type de contrôle" required>
                <input className="input" value={conformite.typeControle} onChange={e => setConformite(v => ({ ...v, typeControle: e.target.value }))} />
              </FormField>
              <FormField label="Équipement contrôlé" required>
                <select className="input" value={conformite.equipement} onChange={e => setConformite(v => ({ ...v, equipement: e.target.value }))}>
                  {equipementOptions()}
                </select>
              </FormField>
              <FormField label="Organisme de contrôle">
                <input className="input" value={conformite.organisme} onChange={e => setConformite(v => ({ ...v, organisme: e.target.value }))} />
              </FormField>
              <div className="g2c" style={{ gap: 10 }}>
                <FormField label="Dernière date">
                  <input className="input" type="date" value={conformite.dateDerniere} onChange={e => setConformite(v => ({ ...v, dateDerniere: e.target.value }))} />
                </FormField>
                <FormField label="Date d'échéance" required>
                  <input className="input" type="date" value={conformite.dateEcheance} onChange={e => setConformite(v => ({ ...v, dateEcheance: e.target.value }))} />
                </FormField>
                <FormField label="Périodicité mois">
                  <input className="input" type="number" min={1} value={conformite.periodiciteMois} onChange={e => setConformite(v => ({ ...v, periodiciteMois: Number(e.target.value) }))} />
                </FormField>
              </div>
              <FormField label="Statut du contrôle" required>
                <select className="input" value={conformite.statut} onChange={e => setConformite(v => ({ ...v, statut: e.target.value }))}>
                  <option value="valid">Conforme</option>
                  <option value="due_soon">À planifier</option>
                  <option value="expired">Expiré</option>
                </select>
              </FormField>
              <FormField label="Document ou référence">
                <input className="input" value={conformite.document} onChange={e => setConformite(v => ({ ...v, document: e.target.value }))} />
              </FormField>
              <FormField label="Observations">
                <textarea className="input" value={conformite.observations} onChange={e => setConformite(v => ({ ...v, observations: e.target.value }))} />
              </FormField>
              <button className="btn btn-primary" disabled={saving} onClick={handleCreateConformite}>Enregistrer contrôle</button>
            </div>
          </div>
          <div className="card">
            <div className="ch"><span className="ct">Suivi conformité</span></div>
            <div className="tw">
              <table className="table">
                <thead>
                  <tr>
                    <th>Contrôle</th>
                    <th>Équipement</th>
                    <th>Organisme</th>
                    <th>Périodicité</th>
                    <th>Échéance</th>
                    <th>Statut</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.conformites.map(item => (
                    <tr key={item._id}>
                      <td>{item.typeControle}</td>
                      <td>{item.equipement?.nom ?? '-'}</td>
                      <td>{item.organisme ?? '-'}</td>
                      <td>{item.periodiciteMois ?? 12} mois</td>
                      <td>{dateShort(item.dateEcheance)}</td>
                      <td><span className="badge badge-info">{item.statut}</span></td>
                      <td><button className="btn btn-danger btn-xs" disabled={saving} onClick={() => handleDeleteConformite(item)}>Supprimer</button></td>
                    </tr>
                  ))}
                  {!data.conformites.length && <tr><td colSpan={7} className="ts2">Aucun contrôle.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  )
}