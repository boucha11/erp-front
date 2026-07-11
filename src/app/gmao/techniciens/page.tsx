'use client'

import { useEffect, useState } from 'react'
import AppLayout from '@/components/AppLayout'
import { useRole } from '@/components/RoleContext'
import { type ApiUser, gmaoApi } from '@/lib/api'

type SessionType = 'technician' | 'manager'

const emptyForm = (type: SessionType = 'technician') => ({
  sessionType: type,
  nom: '',
  prenom: '',
  email: '',
  password: '',
  specialite: '',
  telephone: '',
  adresse: '',
  cin: '',
  departement: type === 'manager' ? 'Maintenance' : '',
  habilitations: '',
  certifications: '',
  astreintes: '',
})

type SessionForm = ReturnType<typeof emptyForm>
type FormErrors = Partial<Record<keyof SessionForm, string>>
type EditForm = Omit<SessionForm, 'sessionType' | 'password'>

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const phonePattern = /^[0-9+\s-]{8,20}$/
const cinPattern = /^[0-9]{8}$/

function toList(value: string) {
  return value.split(',').map(item => item.trim()).filter(Boolean)
}

function listText(value?: string[]) {
  return value?.length ? value.join(', ') : '-'
}

function buildPayload(values: SessionForm) {
  return {
    nom: values.nom.trim(),
    prenom: values.prenom.trim(),
    email: values.email.trim().toLowerCase(),
    password: values.password,
    specialite: values.specialite.trim(),
    telephone: values.telephone.trim(),
    adresse: values.adresse.trim(),
    cin: values.cin.trim(),
    departement: values.departement.trim(),
    habilitations: toList(values.habilitations),
    certifications: toList(values.certifications),
    astreintes: values.astreintes.trim(),
  }
}

function buildEditPayload(values: EditForm, sessionType: SessionType) {
  return buildPayload({ ...values, sessionType, password: '' })
}

function validateForm(values: SessionForm) {
  const errors: FormErrors = {}
  if (!values.nom.trim()) errors.nom = 'Nom obligatoire.'
  else if (values.nom.trim().length < 2) errors.nom = 'Minimum 2 caractères.'
  if (!values.prenom.trim()) errors.prenom = 'Prénom obligatoire.'
  else if (values.prenom.trim().length < 2) errors.prenom = 'Minimum 2 caractères.'
  if (!values.email.trim()) errors.email = 'Email obligatoire.'
  else if (!emailPattern.test(values.email.trim())) errors.email = 'Email invalide.'
  if (!values.telephone.trim()) errors.telephone = 'Téléphone obligatoire.'
  else if (!phonePattern.test(values.telephone.trim())) errors.telephone = 'Téléphone invalide.'
  if (!values.adresse.trim()) errors.adresse = 'Adresse obligatoire.'
  else if (values.adresse.trim().length < 5) errors.adresse = 'Adresse trop courte.'
  if (!values.cin.trim()) errors.cin = 'CIN obligatoire.'
  else if (!cinPattern.test(values.cin.trim())) errors.cin = 'Le CIN doit contenir 8 chiffres.'
  if (values.sessionType === 'technician' && !values.specialite.trim()) errors.specialite = 'Spécialité obligatoire.'
  else if (values.sessionType === 'technician' && values.specialite.trim().length < 2) errors.specialite = 'Spécialité trop courte.'
  if (values.sessionType === 'manager' && !values.departement.trim()) errors.departement = 'Département obligatoire.'
  if (!values.habilitations.trim()) errors.habilitations = 'Habilitations obligatoires.'
  return errors
}

function validateEditForm(values: EditForm, sessionType: SessionType) {
  return validateForm({ ...values, sessionType, password: 'motdepasse-auto' })
}

export default function TechniciensPage() {
  const { role } = useRole()
  const isAdmin = role === 'admin'
  const [techniciens, setTechniciens] = useState<ApiUser[]>([])
  const [responsables, setResponsables] = useState<ApiUser[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState('')
  const [editing, setEditing] = useState<ApiUser | null>(null)
  const [editingType, setEditingType] = useState<SessionType>('technician')
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [editForm, setEditForm] = useState<EditForm>({
    nom: '',
    prenom: '',
    email: '',
    specialite: '',
    telephone: '',
    adresse: '',
    cin: '',
    departement: '',
    habilitations: '',
    certifications: '',
    astreintes: '',
  })
  const [submitted, setSubmitted] = useState(false)

  const formErrors = validateForm(form)
  const editErrors = validateEditForm(editForm, editingType)
  const formValid = Object.keys(formErrors).length === 0
  const editValid = Object.keys(editErrors).length === 0
  const createStarted = submitted || Boolean(form.nom || form.prenom || form.email || form.telephone || form.adresse || form.cin || form.specialite || form.departement || form.habilitations || form.certifications || form.astreintes)

  useEffect(() => {
    gmaoApi.getTechniciens()
      .then(setTechniciens)
      .catch(err => setError(err instanceof Error ? err.message : 'Chargement impossible'))
  }, [])

  useEffect(() => {
    if (!isAdmin) return
    gmaoApi.getResponsables()
      .then(setResponsables)
      .catch(() => {})
  }, [isAdmin])

  function setSessionType(sessionType: SessionType) {
    setForm(current => ({
      ...current,
      sessionType,
      password: '',
      departement: sessionType === 'manager' ? 'Maintenance' : current.departement,
    }))
  }

  async function handleCreate() {
    setSubmitted(true)
    setError('')
    if (!formValid) {
      setError('Veuillez vérifier les champs du formulaire.')
      return
    }

    setSaving(true)
    try {
      if (form.sessionType === 'manager') {
        if (!isAdmin) {
          setError('Seul un administrateur peut créer un responsable de maintenance.')
          return
        }
        const result = await gmaoApi.createResponsable(buildPayload(form))
        setResponsables(items => [result.user, ...items])
        setCredentials(result.credentials)
        setForm(emptyForm('manager'))
        setSubmitted(false)
      } else {
        const result = await gmaoApi.createTechnicien(buildPayload(form))
        setTechniciens(items => [result.user, ...items])
        setCredentials(result.credentials)
        setForm(emptyForm('technician'))
        setSubmitted(false)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création impossible')
    } finally {
      setSaving(false)
    }
  }

  function openEdit(user: ApiUser, sessionType: SessionType = 'technician') {
    setError('')
    setEditing(user)
    setEditingType(sessionType)
    setEditForm({
      nom: user.nom || '',
      prenom: user.prenom || '',
      email: user.email || '',
      specialite: user.specialite || '',
      telephone: user.telephone || '',
      adresse: user.adresse || '',
      cin: user.cin || '',
      departement: user.departement || '',
      habilitations: user.habilitations?.join(', ') || '',
      certifications: user.certifications?.join(', ') || '',
      astreintes: user.astreintes || '',
    })
  }

  async function handleUpdate() {
    if (!editing) return
    setError('')
    if (!editValid) {
      setError('Veuillez vérifier les champs du formulaire.')
      return
    }

    setSaving(true)
    try {
      const updated = editingType === 'manager'
        ? await gmaoApi.updateResponsable(editing._id, buildEditPayload(editForm, 'manager'))
        : await gmaoApi.updateTechnicien(editing._id, buildEditPayload(editForm, 'technician'))
      if (editingType === 'manager') {
        setResponsables(items => items.map(item => item._id === updated._id ? updated : item))
      } else {
        setTechniciens(items => items.map(item => item._id === updated._id ? updated : item))
      }
      setEditing(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Modification impossible')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(technicien: ApiUser) {
    const ok = window.confirm(`Supprimer le technicien ${technicien.prenom} ${technicien.nom} ?`)
    if (!ok) return

    setError('')
    setDeletingId(technicien._id)
    try {
      await gmaoApi.deleteTechnicien(technicien._id)
      setTechniciens(items => items.filter(item => item._id !== technicien._id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible')
    } finally {
      setDeletingId('')
    }
  }

  async function handleDeleteResponsable(responsable: ApiUser) {
    const ok = window.confirm(`Supprimer le responsable maintenance ${responsable.prenom} ${responsable.nom} ?`)
    if (!ok) return

    setError('')
    setDeletingId(responsable._id)
    try {
      await gmaoApi.deleteResponsable(responsable._id)
      setResponsables(items => items.filter(item => item._id !== responsable._id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible')
    } finally {
      setDeletingId('')
    }
  }

  return (
    <AppLayout>
      <div className="ph flex ic jb">
        <div>
          <h1>Techniciens</h1>
          <p>Création automatique des sessions et identifiants de connexion</p>
        </div>
      </div>

      {error && <div className="ab ab-3" style={{ marginBottom: 14, padding: '10px 14px' }}>{error}</div>}
      {credentials && (
        <div className="ab ab-1" style={{ marginBottom: 14, padding: '12px 14px' }}>
          <div style={{ flex: 1 }}>
            <div className="fw7" style={{ fontSize: 13 }}>Session créée automatiquement</div>
            <div className="mono" style={{ fontSize: 12.5, marginTop: 4 }}>Email: {credentials.email} | Mot de passe: {credentials.password}</div>
            <div style={{ fontSize: 12, color: 'var(--t500)', marginTop: 4 }}>Cette personne peut maintenant se connecter depuis la page de connexion.</div>
          </div>
        </div>
      )}

      <div className="g2c" style={{ gap: 16 }}>
        <div className="card">
          <div className="ch"><span className="ct">Nouvelle session</span></div>
          <div className="cp flex fc g12">
            {isAdmin && (
              <div className="ir">
                <label className="irl">Type de session</label>
                <select className="input mt6" value={form.sessionType} onChange={e => setSessionType(e.target.value as SessionType)}>
                  <option value="technician">Technicien</option>
                  <option value="manager">Responsable maintenance</option>
                </select>
              </div>
            )}
            <div className="g2c" style={{ gap: 10 }}>
              <div className="ir"><label className="irl">Nom *</label><input className="input mt6" maxLength={40} value={form.nom} onChange={e => setForm(v => ({ ...v, nom: e.target.value }))} />{createStarted && formErrors.nom && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{formErrors.nom}</div>}</div>
              <div className="ir"><label className="irl">Prénom *</label><input className="input mt6" maxLength={40} value={form.prenom} onChange={e => setForm(v => ({ ...v, prenom: e.target.value }))} />{createStarted && formErrors.prenom && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{formErrors.prenom}</div>}</div>
            </div>
            <div className="g2c" style={{ gap: 10 }}>
              <div className="ir"><label className="irl">Email *</label><input type="email" className="input mt6" maxLength={80} value={form.email} onChange={e => setForm(v => ({ ...v, email: e.target.value.trim().toLowerCase() }))} />{createStarted && formErrors.email && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{formErrors.email}</div>}</div>
            </div>
            <div className="g2c" style={{ gap: 10 }}>
              <div className="ir"><label className="irl">Téléphone *</label><input className="input mt6" maxLength={20} value={form.telephone} onChange={e => setForm(v => ({ ...v, telephone: e.target.value.replace(/[^0-9+\s-]/g, '') }))} />{createStarted && formErrors.telephone && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{formErrors.telephone}</div>}</div>
              <div className="ir"><label className="irl">CIN *</label><input className="input mt6" maxLength={8} value={form.cin} onChange={e => setForm(v => ({ ...v, cin: e.target.value.replace(/\D/g, '').slice(0, 8) }))} />{createStarted && formErrors.cin && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{formErrors.cin}</div>}</div>
            </div>
            <div className="g2c" style={{ gap: 10 }}>
              {form.sessionType === 'technician' && <div className="ir"><label className="irl">Spécialité *</label><input className="input mt6" maxLength={60} value={form.specialite} onChange={e => setForm(v => ({ ...v, specialite: e.target.value }))} />{createStarted && formErrors.specialite && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{formErrors.specialite}</div>}</div>}
              <div className="ir"><label className="irl">Département {form.sessionType === 'manager' ? '*' : ''}</label><input className="input mt6" maxLength={60} value={form.departement} onChange={e => setForm(v => ({ ...v, departement: e.target.value }))} />{createStarted && formErrors.departement && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{formErrors.departement}</div>}</div>
            </div>
            <div className="ir"><label className="irl">Adresse *</label><input className="input mt6" maxLength={120} value={form.adresse} onChange={e => setForm(v => ({ ...v, adresse: e.target.value }))} />{createStarted && formErrors.adresse && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{formErrors.adresse}</div>}</div>
            <div className="g2c" style={{ gap: 10 }}>
              <div className="ir"><label className="irl">Habilitations *</label><input className="input mt6" value={form.habilitations} onChange={e => setForm(v => ({ ...v, habilitations: e.target.value }))} />{createStarted && formErrors.habilitations && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{formErrors.habilitations}</div>}</div>
              <div className="ir"><label className="irl">Certifications</label><input className="input mt6" value={form.certifications} onChange={e => setForm(v => ({ ...v, certifications: e.target.value }))} /></div>
            </div>
            <div className="ir"><label className="irl">Astreintes</label><input className="input mt6" value={form.astreintes} onChange={e => setForm(v => ({ ...v, astreintes: e.target.value }))} /></div>
            <button className="btn btn-primary" disabled={saving || !formValid} onClick={handleCreate} style={{ justifyContent: 'center' }}>
              {saving ? 'Création...' : form.sessionType === 'manager' ? 'Créer un responsable maintenance' : 'Créer un technicien'}
            </button>
          </div>
        </div>

        <div className="flex fc g16">
          {isAdmin && (
            <div className="card">
              <div className="ch"><span className="ct">Responsables maintenance</span><span className="chip">{responsables.length}</span></div>
              <div className="tw">
                <table className="table">
                  <thead><tr><th>Nom</th><th>Email</th><th>Département</th><th></th></tr></thead>
                  <tbody>
                    {responsables.map(r => (
                      <tr key={r._id}>
                        <td>{r.prenom} {r.nom}</td>
                        <td>{r.email}</td>
                        <td>{r.departement || '-'}</td>
                        <td>
                          <div className="flex g8">
                            <button className="btn btn-secondary btn-sm" onClick={() => openEdit(r, 'manager')}>Modifier</button>
                            <button className="btn btn-danger btn-sm" disabled={deletingId === r._id} onClick={() => handleDeleteResponsable(r)}>{deletingId === r._id ? 'Suppression...' : 'Supprimer'}</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className="card">
            <div className="ch"><span className="ct">Liste des techniciens</span><span className="chip">{techniciens.length}</span></div>
            <div className="tw">
              <table className="table">
                <thead><tr><th>Nom</th><th>Coordonnées</th><th>Compétences</th><th>Astreintes</th><th>Charge</th><th></th></tr></thead>
                <tbody>
                  {techniciens.map(t => (
                    <tr key={t._id}>
                      <td><div className="fw6" style={{ fontSize: 13 }}>{t.prenom} {t.nom}</div><div className="mono tm" style={{ fontSize: 10.5 }}>{t.cin || '-'}</div></td>
                      <td><div style={{ fontSize: 12.5 }}>{t.email}</div><div style={{ fontSize: 11.5, color: 'var(--t400)' }}>{t.telephone || '-'}</div><div style={{ fontSize: 11.5, color: 'var(--t400)' }}>{t.adresse || '-'}</div></td>
                      <td>
                        <div style={{ fontSize: 12.5 }}>{t.specialite || '-'}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--t400)' }}>{listText(t.habilitations)}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--t400)' }}>{listText(t.certifications)}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: 12.5 }}>{t.astreintes || '-'}</div>
                      </td>
                      <td>{t.charge ?? 0}%</td>
                      <td>
                        <div className="flex g8">
                          <button className="btn btn-secondary btn-sm" onClick={() => openEdit(t, 'technician')}>Modifier</button>
                          <button className="btn btn-danger btn-sm" disabled={deletingId === t._id} onClick={() => handleDelete(t)}>{deletingId === t._id ? 'Suppression...' : 'Supprimer'}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {techniciens.length === 0 && <div style={{ padding: 30, textAlign: 'center', color: 'var(--t400)' }}>Aucun technicien actif trouvé.</div>}
            </div>
          </div>
        </div>
      </div>

      {editing && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setEditing(null) }}>
          <div className="modal" style={{ maxWidth: 720 }}>
            <div className="modal-h">
              <div>
                <div style={{ fontSize: 11, color: 'var(--t400)', fontWeight: 600 }}>{editingType === 'manager' ? 'RESPONSABLE MAINTENANCE' : 'TECHNICIEN'}</div>
                <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>{editingType === 'manager' ? 'Modifier le responsable maintenance' : 'Modifier le technicien'}</div>
              </div>
              <button className="cls" onClick={() => setEditing(null)}>×</button>
            </div>
            <div className="modal-b flex fc g12">
              <div className="g2c" style={{ gap: 10 }}>
                <div className="ir"><label className="irl">Nom *</label><input className="input mt6" maxLength={40} value={editForm.nom} onChange={e => setEditForm(v => ({ ...v, nom: e.target.value }))} />{editErrors.nom && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{editErrors.nom}</div>}</div>
                <div className="ir"><label className="irl">Prénom *</label><input className="input mt6" maxLength={40} value={editForm.prenom} onChange={e => setEditForm(v => ({ ...v, prenom: e.target.value }))} />{editErrors.prenom && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{editErrors.prenom}</div>}</div>
              </div>
              <div className="g2c" style={{ gap: 10 }}>
                <div className="ir"><label className="irl">Email *</label><input type="email" className="input mt6" maxLength={80} value={editForm.email} onChange={e => setEditForm(v => ({ ...v, email: e.target.value.trim().toLowerCase() }))} />{editErrors.email && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{editErrors.email}</div>}</div>
                <div className="ir"><label className="irl">Téléphone *</label><input className="input mt6" maxLength={20} value={editForm.telephone} onChange={e => setEditForm(v => ({ ...v, telephone: e.target.value.replace(/[^0-9+\s-]/g, '') }))} />{editErrors.telephone && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{editErrors.telephone}</div>}</div>
              </div>
              <div className="g2c" style={{ gap: 10 }}>
                {editingType === 'technician' ? (
                  <div className="ir"><label className="irl">Spécialité *</label><input className="input mt6" maxLength={60} value={editForm.specialite} onChange={e => setEditForm(v => ({ ...v, specialite: e.target.value }))} />{editErrors.specialite && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{editErrors.specialite}</div>}</div>
                ) : (
                  <div className="ir"><label className="irl">Spécialité</label><input className="input mt6" maxLength={60} value={editForm.specialite} onChange={e => setEditForm(v => ({ ...v, specialite: e.target.value }))} /></div>
                )}
                <div className="ir"><label className="irl">CIN *</label><input className="input mt6" maxLength={8} value={editForm.cin} onChange={e => setEditForm(v => ({ ...v, cin: e.target.value.replace(/\D/g, '').slice(0, 8) }))} />{editErrors.cin && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{editErrors.cin}</div>}</div>
              </div>
              <div className="ir"><label className="irl">Département {editingType === 'manager' ? '*' : ''}</label><input className="input mt6" maxLength={60} value={editForm.departement} onChange={e => setEditForm(v => ({ ...v,  departement: e.target.value }))} />{editErrors.departement && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{editErrors.departement}</div>}</div>
              <div className="ir"><label className="irl">Adresse *</label><input className="input mt6" maxLength={120} value={editForm.adresse} onChange={e => setEditForm(v => ({ ...v, adresse: e.target.value }))} />{editErrors.adresse && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{editErrors.adresse}</div>}</div>
              <div className="g2c" style={{ gap: 10 }}>
                <div className="ir"><label className="irl">Habilitations *</label><input className="input mt6" value={editForm.habilitations} onChange={e => setEditForm(v => ({ ...v, habilitations: e.target.value }))} />{editErrors.habilitations && <div style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 4 }}>{editErrors.habilitations}</div>}</div>
                <div className="ir"><label className="irl">Certifications</label><input className="input mt6" value={editForm.certifications} onChange={e => setEditForm(v => ({ ...v, certifications: e.target.value }))} /></div>
              </div>
              <div className="ir"><label className="irl">Astreintes</label><input className="input mt6" value={editForm.astreintes} onChange={e => setEditForm(v => ({ ...v, astreintes: e.target.value }))} /></div>
              <div className="flex g8 mt4">
                <button className="btn btn-primary" disabled={saving || !editValid} onClick={handleUpdate} style={{ flex: 1, justifyContent: 'center' }}>{saving ? 'Enregistrement...' : 'Enregistrer'}</button>
                <button className="btn btn-secondary" onClick={() => setEditing(null)}>Annuler</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  )
}