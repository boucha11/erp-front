'use client'

import { useEffect, useMemo, useState } from 'react'
import AppLayout from '@/components/AppLayout'
import { type ApiEquipement, type ApiRca, type ApiRcaStatus, type RcaPayload, gmaoApi } from '@/lib/api'

const emptyForm: RcaPayload = {
  titre: '',
  equipement: '',
  descriptionProbleme: '',
  pourquoi1: 'Pourquoi la panne est-elle arrivée ?',
  reponse1: '',
  pourquoi2: 'Pourquoi cette cause est-elle survenue ?',
  reponse2: '',
  pourquoi3: "Pourquoi cela n'a-pas été évité ?",
  reponse3: '',
  pourquoi4: "Pourquoi le problème n'a-t-il pas été détecté plus tôt ?",
  reponse4: '',
  pourquoi5: 'Pourquoi la cause profonde existe-t-elle encore ?',
  reponse5: '',
  causeRacine: '',
  actionCorrective: '',
  actionPreventive: '',
  responsable: '',
  dateEcheance: '',
  statut: 'Ouvert',
}

type Errors = Partial<Record<keyof RcaPayload, string>>

function dateShort(value?: string) {
  return value ? value.slice(0, 10) : '-'
}

function equipementName(item: ApiRca) {
  if (!item.equipement || typeof item.equipement === 'string') return '-'
  return item.equipement.nom ?? item.equipement.idEquipement ?? '-'
}

function statutBadge(statut: ApiRcaStatus) {
  if (statut === 'Cloture') return 'badge-success'
  if (statut === 'En cours') return 'badge-info'
  return 'badge-warning'
}

function validate(form: RcaPayload) {
  const errors: Errors = {}
  if (!form.titre.trim()) errors.titre = 'Titre obligatoire'
  if (!form.equipement) errors.equipement = 'Équipement obligatoire'
  if (!form.descriptionProbleme.trim()) errors.descriptionProbleme = 'Description obligatoire'
  if (!form.causeRacine.trim()) errors.causeRacine = 'Cause racine obligatoire'
  if (!form.responsable.trim()) errors.responsable = 'Responsable obligatoire'
  return errors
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

export default function RcaPage() {
  const [items, setItems] = useState<ApiRca[]>([])
  const [equipements, setEquipements] = useState<ApiEquipement[]>([])
  const [form, setForm] = useState<RcaPayload>(emptyForm)
  const [editingId, setEditingId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const errors = useMemo(() => validate(form), [form])
  const invalid = Object.keys(errors).length > 0

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    setError('')
    try {
      const [rcas, machines] = await Promise.all([
        gmaoApi.getRcas(),
        gmaoApi.getEquipements({ limit: 100 }),
      ])
      setItems(rcas)
      setEquipements(machines.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chargement impossible')
    }
  }

  function update<K extends keyof RcaPayload>(key: K, value: RcaPayload[K]) {
    setForm(current => ({ ...current, [key]: value }))
  }

  async function submit() {
    if (invalid) return
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      if (editingId) {
        await gmaoApi.updateRca(editingId, form)
        setSuccess('RCA modifié.')
      } else {
        await gmaoApi.createRca(form)
        setSuccess('RCA créé.')
      }
      setForm(emptyForm)
      setEditingId('')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible')
    } finally {
      setSaving(false)
    }
  }

  function edit(item: ApiRca) {
    setEditingId(item._id)
    setForm({
      titre: item.titre ?? '',
      equipement: typeof item.equipement === 'object' ? item.equipement._id ?? item.equipement.id ?? '' : '',
      descriptionProbleme: item.descriptionProbleme ?? '',
      pourquoi1: item.pourquoi1 ?? emptyForm.pourquoi1,
      reponse1: item.reponse1 ?? '',
      pourquoi2: item.pourquoi2 ?? emptyForm.pourquoi2,
      reponse2: item.reponse2 ?? '',
      pourquoi3: item.pourquoi3 ?? emptyForm.pourquoi3,
      reponse3: item.reponse3 ?? '',
      pourquoi4: item.pourquoi4 ?? emptyForm.pourquoi4,
      reponse4: item.reponse4 ?? '',
      pourquoi5: item.pourquoi5 ?? emptyForm.pourquoi5,
      reponse5: item.reponse5 ?? '',
      causeRacine: item.causeRacine ?? '',
      actionCorrective: item.actionCorrective ?? '',
      actionPreventive: item.actionPreventive ?? '',
      responsable: item.responsable ?? '',
      dateEcheance: dateShort(item.dateEcheance) === '-' ? '' : dateShort(item.dateEcheance),
      statut: item.statut,
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function remove(item: ApiRca) {
    if (!window.confirm(`Supprimer le RCA ${item.reference} ?`)) return
    setError('')
    setSuccess('')
    try {
      await gmaoApi.deleteRca(item._id)
      setSuccess('RCA supprimé.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible')
    }
  }

  function cancel() {
    setForm(emptyForm)
    setEditingId('')
    setError('')
    setSuccess('')
  }

  return (
    <AppLayout>
      <div className="ph flex jb ic g12 fw">
        <div>
          <h1>RCA 5 Pourquoi</h1>
          <p>Analyse simple des pannes pour identifier la cause racine.</p>
        </div>
        <button className="btn btn-secondary" onClick={loadData}>Actualiser</button>
      </div>

      {error && <div className="ab ab-3" style={{marginBottom:14}}>{error}</div>}
      {success && <div className="ab ab-1" style={{marginBottom:14}}>{success}</div>}

      <div className="card" style={{marginBottom:18}}>
        <div className="ch"><span className="ct">{editingId ? 'Modifier RCA' : 'Nouveau RCA'}</span></div>
        <div className="cp flex fc g12">
          <div className="g3c">
            <Field label="Titre" required error={errors.titre}><input className="input" value={form.titre} onChange={e=>update('titre', e.target.value)} /></Field>
            <Field label="Équipement" required error={errors.equipement}>
              <select className="input" value={form.equipement} onChange={e=>update('equipement', e.target.value)}>
                <option value="">Sélectionner</option>
                {equipements.map(eq=><option key={eq.mongoId ?? eq.idEquipement} value={eq.mongoId ?? eq.idEquipement}>{eq.nom} - {eq.idEquipement}</option>)}
              </select>
            </Field>
            <Field label="Responsable" required error={errors.responsable}><input className="input" value={form.responsable} onChange={e=>update('responsable', e.target.value)} /></Field>
            <Field label="Date échéance"><input className="input" type="date" value={form.dateEcheance} onChange={e=>update('dateEcheance', e.target.value)} /></Field>
            <Field label="Statut"><select className="input" value={form.statut} onChange={e=>update('statut', e.target.value as ApiRcaStatus)}><option>Ouvert</option><option>En cours</option><option>Cloture</option></select></Field>
          </div>

          <Field label="Description du problème" required error={errors.descriptionProbleme}><textarea className="input" rows={3} value={form.descriptionProbleme} onChange={e=>update('descriptionProbleme', e.target.value)} /></Field>

          <div className="g2c">
            <Field label="Pourquoi 1"><input className="input" value={form.pourquoi1} onChange={e=>update('pourquoi1', e.target.value)} /></Field>
            <Field label="Réponse 1"><input className="input" value={form.reponse1} onChange={e=>update('reponse1', e.target.value)} /></Field>
            <Field label="Pourquoi 2"><input className="input" value={form.pourquoi2} onChange={e=>update('pourquoi2', e.target.value)} /></Field>
            <Field label="Réponse 2"><input className="input" value={form.reponse2} onChange={e=>update('reponse2', e.target.value)} /></Field>
            <Field label="Pourquoi 3"><input className="input" value={form.pourquoi3} onChange={e=>update('pourquoi3', e.target.value)} /></Field>
            <Field label="Réponse 3"><input className="input" value={form.reponse3} onChange={e=>update('reponse3', e.target.value)} /></Field>
            <Field label="Pourquoi 4"><input className="input" value={form.pourquoi4} onChange={e=>update('pourquoi4', e.target.value)} /></Field>
            <Field label="Réponse 4"><input className="input" value={form.reponse4} onChange={e=>update('reponse4', e.target.value)} /></Field>
            <Field label="Pourquoi 5"><input className="input" value={form.pourquoi5} onChange={e=>update('pourquoi5', e.target.value)} /></Field>
            <Field label="Réponse 5"><input className="input" value={form.reponse5} onChange={e=>update('reponse5', e.target.value)} /></Field>
          </div>

          <Field label="Cause racine" required error={errors.causeRacine}><textarea className="input" rows={2} value={form.causeRacine} onChange={e=>update('causeRacine', e.target.value)} /></Field>
          <div className="g2c">
            <Field label="Action corrective"><textarea className="input" rows={2} value={form.actionCorrective} onChange={e=>update('actionCorrective', e.target.value)} /></Field>
            <Field label="Action préventive"><textarea className="input" rows={2} value={form.actionPreventive} onChange={e=>update('actionPreventive', e.target.value)} /></Field>
          </div>

          <div className="flex je g8">
            <button className="btn btn-secondary" onClick={cancel}>Annuler</button>
            <button className="btn btn-primary" disabled={invalid || saving} onClick={submit}>{saving ? 'Enregistrement...' : editingId ? 'Modifier' : 'Enregistrer'}</button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="ch"><span className="ct">RCA créés</span><span className="chip">{items.length} résultat(s)</span></div>
        <div className="tw">
          <table className="table">
            <thead><tr><th>Référence</th><th>Titre</th><th>Équipement</th><th>Cause racine</th><th>Responsable</th><th>Statut</th><th>Actions</th></tr></thead>
            <tbody>
              {items.map(item=>(
                <tr key={item._id}>
                  <td className="fw7">{item.reference}</td>
                  <td>{item.titre}</td>
                  <td>{equipementName(item)}</td>
                  <td>{item.causeRacine}</td>
                  <td>{item.responsable}</td>
                  <td><span className={`badge ${statutBadge(item.statut)}`}>{item.statut === 'Cloture' ? 'Clôturé' : item.statut}</span></td>
                  <td><div className="flex g6"><button className="btn btn-secondary btn-xs" onClick={()=>edit(item)}>Modifier</button><button className="btn btn-danger btn-xs" onClick={()=>remove(item)}>Supprimer</button></div></td>
                </tr>
              ))}
              {!items.length && <tr><td colSpan={7} className="ts2">Aucun RCA créé.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  )
}