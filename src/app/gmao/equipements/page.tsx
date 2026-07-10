'use client'

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import Link from 'next/link'
import AppLayout from '@/components/AppLayout'
import { type Equipement, type EquipementDocumentType, EQ_STAT_CLS, EQ_STAT_LABEL, EQ_DOT_CLS, OT_TYPE_CLS, OT_TYPE_LABEL } from '@/data/gmao'
import { type ApiEquipement, type ApiOrdreTravail, type CreateEquipementPayload, gmaoApi } from '@/lib/api'

const XIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
)

type EquipementForm = {
  idEquipement: string
  nom: string
  type: string
  localisation: string
  site: string
  batiment: string
  ligne: string
  etat: Equipement['etat']
  dateInstallation: string
  dateMiseEnService: string
  fournisseur: string
  marque: string
  modele: string
  numeroSerie: string
  coutAcquisition: number
  valeurNette: number
  planFrequenceJours: number
  planDerniereMaintenance: string
  planProchaineMaintenance: string
  planCompliancePct: number
  qrCode: string
  rfidTag: string
  documentNom: string
  documentType: EquipementDocumentType
  documentUrl: string
}

const equipementTypes = ['Machine-outil', 'Presse', 'Robot industriel', 'Utilitaire', 'Manutention', 'Thermique', 'Électrique', 'Pneumatique', 'Hydraulique', 'Autre']
const documentTypes: EquipementDocumentType[] = ['manuel', 'plan', 'schema', 'certificat', 'autre']

function today() {
  return new Date().toISOString().split('T')[0]
}

const initialForm = (): EquipementForm => ({
  idEquipement: '',
  nom: '',
  type: 'Machine-outil',
  localisation: '',
  site: 'Site principal',
  batiment: '',
  ligne: '',
  etat: 'operational',
  dateInstallation: today(),
  dateMiseEnService: '',
  fournisseur: '',
  marque: '',
  modele: '',
  numeroSerie: '',
  coutAcquisition: 0,
  valeurNette: 0,
  planFrequenceJours: 90,
  planDerniereMaintenance: '',
  planProchaineMaintenance: '',
  planCompliancePct: 100,
  qrCode: '',
  rfidTag: '',
  documentNom: '',
  documentType: 'manuel',
  documentUrl: '',
})

function cleanText(value: string) {
  const trimmed = value.trim()
  return trimmed || undefined
}

function buildEquipementPayload(values: EquipementForm): CreateEquipementPayload {
  const document = cleanText(values.documentNom) || cleanText(values.documentUrl)
    ? [{ nom: cleanText(values.documentNom), type: values.documentType, url: cleanText(values.documentUrl) }]
    : undefined

  return {
    idEquipement: values.idEquipement.trim(),
    nom: values.nom.trim(),
    type: values.type,
    localisation: values.localisation.trim(),
    site: cleanText(values.site),
    batiment: cleanText(values.batiment),
    ligne: cleanText(values.ligne),
    etat: values.etat,
    dateInstallation: values.dateInstallation,
    dateMiseEnService: cleanText(values.dateMiseEnService),
    fournisseur: cleanText(values.fournisseur),
    marque: cleanText(values.marque),
    modele: cleanText(values.modele),
    numeroSerie: cleanText(values.numeroSerie),
    coutAcquisition: Number(values.coutAcquisition) || 0,
    valeurNette: Number(values.valeurNette) || 0,
    planPreventif: {
      frequenceJours: Number(values.planFrequenceJours) || 90,
      derniereMaintenance: cleanText(values.planDerniereMaintenance),
      prochaineMaintenance: cleanText(values.planProchaineMaintenance),
      compliancePct: Number(values.planCompliancePct) || 100,
    },
    qrCode: cleanText(values.qrCode),
    rfidTag: cleanText(values.rfidTag),
    documents: document,
  }
}

function equipementToForm(eq: ApiEquipement): EquipementForm {
  const doc = eq.documents?.[0]
  return {
    idEquipement: eq.idEquipement,
    nom: eq.nom,
    type: eq.type,
    localisation: eq.localisation,
    site: eq.site || 'Site principal',
    batiment: eq.batiment || '',
    ligne: eq.ligne || '',
    etat: eq.etat,
    dateInstallation: eq.dateInstallation || today(),
    dateMiseEnService: eq.dateMiseEnService || '',
    fournisseur: eq.fournisseur || '',
    marque: eq.marque || '',
    modele: eq.modele || '',
    numeroSerie: eq.numeroSerie || '',
    coutAcquisition: eq.coutAcquisition ?? 0,
    valeurNette: eq.valeurNette ?? 0,
    planFrequenceJours: eq.planPreventif?.frequenceJours ?? 90,
    planDerniereMaintenance: eq.planPreventif?.derniereMaintenance || '',
    planProchaineMaintenance: eq.planPreventif?.prochaineMaintenance || '',
    planCompliancePct: eq.planPreventif?.compliancePct ?? 100,
    qrCode: eq.qrCode || '',
    rfidTag: eq.rfidTag || '',
    documentNom: doc?.nom || '',
    documentType: doc?.type || 'manuel',
    documentUrl: doc?.url || '',
  }
}

export default function EquipementsPage() {
  // --- ÉTATS DES DONNÉES SYNCHRONISÉES ---
  const [equipements, setEquipements] = useState<ApiEquipement[]>([])
  const [sel, setSel] = useState<ApiEquipement | null>(null)
  
  // Nouveaux états alimentés par les routes d'analyses temps réel du serveur
  const [selKPI, setSelKPI] = useState<{ mtbf: number; mttr: number; disponibilite: number; nbPannes: number } | null>(null)
  const [selHist, setSelHist] = useState<ApiOrdreTravail[]>([])

  // --- ÉTATS DES FILTRES ET PAGINATION (TRAITÉS CÔTÉ SERVEUR) ---
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  // --- ÉTATS D'INTERFACE ET MODALES ---
  const [adding, setAdding] = useState(false)
  const [menuEq, setMenuEq] = useState<string | null>(null)
  const [largeView, setLargeView] = useState<{ type: 'rapport' | 'historique'; eq: ApiEquipement } | null>(null)
  const [editing, setEditing] = useState<ApiEquipement | null>(null)
  const [deletingId, setDeletingId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState(initialForm())
  const [editForm, setEditForm] = useState(initialForm())

  // Fermeture automatique des menus contextuels au clic n'importe où
  useEffect(() => {
    if (!menuEq) return
    const closeMenu = () => setMenuEq(null)
    window.addEventListener('click', closeMenu)
    return () => window.removeEventListener('click', closeMenu)
  }, [menuEq])

  // EFFECT 1 : Chargement de la grille des équipements à chaque modification des filtres ou de la page
  useEffect(() => {
    let mounted = true
    
    gmaoApi.getEquipements({ page, limit: 12, search, type: typeFilter })
      .then((res) => {
        if (!mounted) return
        setEquipements(res.data)
        setTotalPages(Math.ceil(res.total / res.limit))
      })
      .catch((err) => {
        console.error("Erreur de chargement", err)
        setError("Impossible de charger les équipements.")
      })

    return () => { mounted = false }
  }, [page, search, typeFilter])

  // EFFECT 2 : Récupération isolée des KPIs globaux et de l'historique quand un équipement est ouvert
  useEffect(() => {
    if (!sel) {
      setSelKPI(null)
      setSelHist([])
      return
    }

    // Extraction sécurisée de l'identifiant Données unique nécessaire pour l'URL du backend
    const targetId = sel.mongoId || (sel as any)._id

    if (!targetId) {
      console.warn("Impossible de charger les détails : identifiant unique manquant.")
      return
    }

    Promise.all([
      gmaoApi.getEquipementKPI(targetId),
      gmaoApi.getEquipementHistorique(targetId)
    ])
      .then(([kpiRes, histRes]) => {
        setSelKPI(kpiRes)
        setSelHist(histRes.data)
      })
      .catch((err) => console.error("Échec du chargement des analytiques de l'équipement", err))
  }, [sel])

  // Action : Soumission du formulaire de création vers la BDD
  async function handleCreateEquipement() {
    setError('')
    if (!form.idEquipement.trim() || !form.nom.trim() || !form.localisation.trim()) {
      setError("L'identifiant, le nom et la localisation sont requis.")
      return
    }

    setSaving(true)
    try {
      const created = await gmaoApi.createEquipement(buildEquipementPayload(form))
      setEquipements(items => [created, ...items])
      setSel(created)
      setAdding(false)
      setForm(initialForm())
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue lors de l'enregistrement.")
    } finally {
      setSaving(false)
    }
  }

  function openEditEquipement(eq: ApiEquipement) {
    setMenuEq(null)
    setError('')
    setEditing(eq)
    setEditForm(equipementToForm(eq))
  }

  async function handleUpdateEquipement() {
    if (!editing?.mongoId) return setError('Identifiant équipement manquant.')
    setError('')
    if (!editForm.idEquipement.trim() || !editForm.nom.trim() || !editForm.localisation.trim()) {
      setError('L\'identifiant, le nom et la localisation sont requis.')
      return
    }
    setSaving(true)
    try {
      const updated = await gmaoApi.updateEquipement(editing.mongoId, buildEquipementPayload(editForm))
      setEquipements(items => items.map(item => item.mongoId === updated.mongoId || item.idEquipement === updated.idEquipement ? updated : item))
      setSel(current => current && (current.mongoId === updated.mongoId || current.idEquipement === updated.idEquipement) ? updated : current)
      setEditing(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Modification impossible.')
    } finally {
      setSaving(false)
    }
  }

  function renderEquipementExtraFields(values: EquipementForm, setValues: Dispatch<SetStateAction<EquipementForm>>) {
    return (
      <>
        <div className="g3c" style={{ gap: 10 }}>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Site</label><input className="input" value={values.site} onChange={e => setValues(v => ({ ...v, site: e.target.value }))} /></div>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Bâtiment</label><input className="input" value={values.batiment} onChange={e => setValues(v => ({ ...v, batiment: e.target.value }))} /></div>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Ligne</label><input className="input" value={values.ligne} onChange={e => setValues(v => ({ ...v, ligne: e.target.value }))} /></div>
        </div>
        <div className="g3c" style={{ gap: 10 }}>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Fournisseur</label><input className="input" value={values.fournisseur} onChange={e => setValues(v => ({ ...v, fournisseur: e.target.value }))} /></div>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Marque</label><input className="input" value={values.marque} onChange={e => setValues(v => ({ ...v, marque: e.target.value }))} /></div>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Modèle</label><input className="input" value={values.modele} onChange={e => setValues(v => ({ ...v, modele: e.target.value }))} /></div>
        </div>
        <div className="g3c" style={{ gap: 10 }}>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>N° série</label><input className="input" value={values.numeroSerie} onChange={e => setValues(v => ({ ...v, numeroSerie: e.target.value }))} /></div>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Coût acquisition</label><input className="input" type="number" min={0} value={values.coutAcquisition} onChange={e => setValues(v => ({ ...v, coutAcquisition: Number(e.target.value) }))} /></div>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Valeur nette</label><input className="input" type="number" min={0} value={values.valeurNette} onChange={e => setValues(v => ({ ...v, valeurNette: Number(e.target.value) }))} /></div>
        </div>
        <div className="g2c" style={{ gap: 10 }}>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Date mise en service</label><input type="date" className="input" value={values.dateMiseEnService} onChange={e => setValues(v => ({ ...v, dateMiseEnService: e.target.value }))} /></div>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Fréquence préventive jours</label><input className="input" type="number" min={1} value={values.planFrequenceJours} onChange={e => setValues(v => ({ ...v, planFrequenceJours: Number(e.target.value) }))} /></div>
        </div>
        <div className="g3c" style={{ gap: 10 }}>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Dernière maintenance</label><input type="date" className="input" value={values.planDerniereMaintenance} onChange={e => setValues(v => ({ ...v, planDerniereMaintenance: e.target.value }))} /></div>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Prochaine maintenance</label><input type="date" className="input" value={values.planProchaineMaintenance} onChange={e => setValues(v => ({ ...v, planProchaineMaintenance: e.target.value }))} /></div>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Compliance %</label><input className="input" type="number" min={0} max={100} value={values.planCompliancePct} onChange={e => setValues(v => ({ ...v, planCompliancePct: Number(e.target.value) }))} /></div>
        </div>
        <div className="g2c" style={{ gap: 10 }}>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>QR code</label><input className="input" value={values.qrCode} onChange={e => setValues(v => ({ ...v, qrCode: e.target.value }))} /></div>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>RFID</label><input className="input" value={values.rfidTag} onChange={e => setValues(v => ({ ...v, rfidTag: e.target.value }))} /></div>
        </div>
        <div className="g3c" style={{ gap: 10 }}>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Document</label><input className="input" value={values.documentNom} onChange={e => setValues(v => ({ ...v, documentNom: e.target.value }))} /></div>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Type document</label><select className="input" value={values.documentType} onChange={e => setValues(v => ({ ...v, documentType: e.target.value as EquipementDocumentType }))}>{documentTypes.map(type => <option key={type} value={type}>{type}</option>)}</select></div>
          <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Lien document</label><input className="input" value={values.documentUrl} onChange={e => setValues(v => ({ ...v, documentUrl: e.target.value }))} /></div>
        </div>
      </>
    )
  }

  async function handleDeleteEquipement(eq: ApiEquipement) {
    if (!eq.mongoId) return setError('Identifiant équipement manquant.')
    if (!window.confirm('Supprimer l\'équipement ' + eq.nom + ' ?')) return
    setMenuEq(null)
    setDeletingId(eq.mongoId)
    setError('')
    try {
      await gmaoApi.deleteEquipement(eq.mongoId)
      setEquipements(items => items.filter(item => item.mongoId !== eq.mongoId))
      setSel(current => current?.mongoId === eq.mongoId ? null : current)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible.')
    } finally {
      setDeletingId('')
    }
  }

  return (
    <AppLayout>
      {/* Top Bar */}
      <div className="ph flex ic jb">
        <div>
          <h1>Référentiel Équipements</h1>
          <p>Données actualisées en temps réel</p>
        </div>
        <button className="btn btn-primary" onClick={() => setAdding(true)}>+ Ajouter un équipement</button>
      </div>

      {/* Inputs de filtrage à la volée */}
      <div className="flex g12 ic" style={{ marginBottom: 16, padding: '0 4px' }}>
        <input 
          type="text" 
          className="input" 
          placeholder="Filtrer par nom, ID, localisation..." 
          value={search} 
          onChange={(e) => { setSearch(e.target.value); setPage(1) }} 
          style={{ maxWidth: 300 }}
        />
        <select 
          className="input" 
          value={typeFilter} 
          onChange={(e) => { setTypeFilter(e.target.value); setPage(1) }} 
          style={{ maxWidth: 200 }}
        >
          <option value="">Tous les types</option>
          <option value="Machine-outil">Machine-outil</option>
          <option value="Presse">Presse</option>
          <option value="Robot industriel">Robot industriel</option>
          <option value="Utilitaire">Utilitaire</option>
          <option value="Manutention">Manutention</option>
          <option value="Thermique">Thermique</option>
        </select>
      </div>

      {error && <div className="ab ab-3" style={{ marginBottom: 14, padding: '10px 14px' }}>{error}</div>}

      <div className="flex g16 ia">
        {/* Grille Principale */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(270px,1fr))', gap: 14 }}>
            {equipements.map(eq => {
              const isSelected = sel?.idEquipement === eq.idEquipement
              return (
                <div 
                  key={eq.idEquipement} 
                  className="card" 
                  style={{ cursor: 'pointer', border: isSelected ? '2px solid var(--primary)' : '' }} 
                  onClick={() => setSel(s => s?.idEquipement === eq.idEquipement ? null : eq)}
                >
                  <div style={{ padding: '16px 18px' }}>
                    <div className="flex jb ic" style={{ marginBottom: 10 }}>
                      <div className="flex ic g8">
                        <span className={`dot ${EQ_DOT_CLS[eq.etat]}`} />
                        <span className={`badge ${EQ_STAT_CLS[eq.etat]}`}>{EQ_STAT_LABEL[eq.etat]}</span>
                      </div>
                      <div className="flex ic g6" style={{ position: 'relative' }}>
                        <span className="mono tm" style={{ fontSize: 10.5 }}>{eq.idEquipement}</span>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={event => {
                            event.stopPropagation()
                            setMenuEq(current => current === eq.idEquipement ? null : eq.idEquipement)
                          }}
                        >
                          ...
                        </button>
                        {menuEq === eq.idEquipement && (
                          <div className="card" onClick={event => event.stopPropagation()} style={{ position: 'absolute', top: 30, right: 0, width: 150, zIndex: 20, padding: 4, boxShadow: 'var(--sh-lg)' }}>
                            <Link href={`/gmao/ordres-travail?equipement=${encodeURIComponent(eq.mongoId || '')}&equipementCode=${encodeURIComponent(eq.idEquipement)}&openCreate=1`} className="nav-a" style={{ padding: '7px 8px' }}>Créer un OT</Link>
                            <button className="nav-a" style={{ width: '100%', border: 0, background: 'transparent', fontFamily: 'var(--font)', textAlign: 'left' }} onClick={() => setLargeView({ type: 'rapport', eq })}>Rapport complet</button>
                            <button className="nav-a" style={{ width: '100%', border: 0, background: 'transparent', fontFamily: 'var(--font)', textAlign: 'left' }} onClick={() => { setSel(eq); setLargeView({ type: 'historique', eq }) }}>Historique complet</button>
                            <button className="nav-a" style={{ width: '100%', border: 0, background: 'transparent', fontFamily: 'var(--font)', textAlign: 'left' }} onClick={() => openEditEquipement(eq)}>Modifier</button>
                            <button className="nav-a" style={{ width: '100%', border: 0, background: 'transparent', fontFamily: 'var(--font)', textAlign: 'left', color: 'var(--danger)' }} disabled={deletingId === eq.mongoId} onClick={() => handleDeleteEquipement(eq)}>{deletingId === eq.mongoId ? 'Suppression...' : 'Supprimer'}</button>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex ic g10" style={{ marginBottom: 10 }}>
                      <div>
                        <div className="fw7 trunc" style={{ fontSize: 13.5, lineHeight: 1.2 }}>{eq.nom}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--t400)', marginTop: 2 }}>{eq.type}</div>
                        {(eq.marque || eq.modele) && <div className="ts2">{[eq.marque, eq.modele].filter(Boolean).join(' ')}</div>}
                      </div>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--t500)', marginBottom: 10 }}>{eq.localisation}{eq.ligne ? ' - ' + eq.ligne : ''}</div>
                    
                    {/* Statistiques figées persistées en BDD */}
                    <div className="g3c" style={{ gap: 6 }}>
                      {[{ l: 'Dispo.', v: `${eq.disponibilite ?? 100}%`, c: (eq.disponibilite ?? 100) >= 95 ? 'var(--success)' : 'var(--danger)' }, { l: 'MTBF', v: `${eq.mtbf ?? 0}h`, c: 'var(--t900)' }, { l: 'MTTR', v: `${eq.mttr ?? 0}h`, c: 'var(--t900)' }].map(s => (
                        <div key={s.l} className="sb"><div className="sbl">{s.l}</div><div className="sbv" style={{ fontSize: 13, color: s.c }}>{s.v}</div></div>
                      ))}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Pagination Contrôlée Serveur */}
          {totalPages > 1 && (
            <div className="flex jc g8" style={{ marginTop: 8 }}>
              <button className="btn btn-secondary btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>« Précédent</button>
              <span className="flex ic style-mono" style={{ fontSize: 13, color: 'var(--t500)' }}>Page {page} sur {totalPages}</span>
              <button className="btn btn-secondary btn-sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Suivant »</button>
            </div>
          )}
        </div>

        {/* Panneau Latéral : Analyse Dynamique Directe */}
        {sel && (
          <aside className="card detail">
            <div className="ch">
              <div><div className="mono tm" style={{ fontSize: 10.5 }}>{sel.idEquipement}</div><div style={{ fontWeight: 700, fontSize: 15, marginTop: 2 }}>{sel.nom}</div></div>
              <button className="cls" onClick={() => setSel(null)}><XIcon /></button>
            </div>
            <div className="cp flex fc g14">
              <div className="flex g6 fw"><span className={`badge ${EQ_STAT_CLS[sel.etat]}`}>{EQ_STAT_LABEL[sel.etat]}</span><span className="chip">{sel.type}</span></div>
              <div className="ir"><span className="irl">Localisation</span><span className="irv">{sel.localisation}</span></div>
              <div className="g3c" style={{ gap: 8 }}>
                <div className="ir"><span className="irl">Site</span><span className="irv">{sel.site || '-'}</span></div>
                <div className="ir"><span className="irl">Bâtiment</span><span className="irv">{sel.batiment || '-'}</span></div>
                <div className="ir"><span className="irl">Ligne</span><span className="irv">{sel.ligne || '-'}</span></div>
              </div>
              <div className="g2c" style={{ gap: 8 }}>
                <div className="ir"><span className="irl">Installation</span><span className="irv">{sel.dateInstallation || '-'}</span></div>
                <div className="ir"><span className="irl">Mise en service</span><span className="irv">{sel.dateMiseEnService || '-'}</span></div>
              </div>
              <div className="g2c" style={{ gap: 8 }}>
                <div className="ir"><span className="irl">Marque / modèle</span><span className="irv">{[sel.marque, sel.modele].filter(Boolean).join(' ') || '-'}</span></div>
                <div className="ir"><span className="irl">N° série</span><span className="irv">{sel.numeroSerie || '-'}</span></div>
              </div>
              <div className="g2c" style={{ gap: 8 }}>
                <div className="ir"><span className="irl">Fournisseur</span><span className="irv">{sel.fournisseur || '-'}</span></div>
                <div className="ir"><span className="irl">Valeur nette</span><span className="irv">{Number(sel.valeurNette ?? 0).toLocaleString('fr-FR')} TND</span></div>
              </div>
              <div className="g2c" style={{ gap: 8 }}>
                <div className="ir"><span className="irl">Plan préventif</span><span className="irv">{sel.planPreventif?.frequenceJours ?? '-'} jours</span></div>
                <div className="ir"><span className="irl">Prochaine maintenance</span><span className="irv">{sel.planPreventif?.prochaineMaintenance || '-'}</span></div>
              </div>
              <div className="g2c" style={{ gap: 8 }}>
                <div className="ir"><span className="irl">QR code</span><span className="irv">{sel.qrCode || '-'}</span></div>
                <div className="ir"><span className="irl">RFID</span><span className="irv">{sel.rfidTag || '-'}</span></div>
              </div>
              {!!sel.documents?.length && <div className="ir"><span className="irl">Document</span><span className="irv">{sel.documents[0].nom || sel.documents[0].url || '-'}</span></div>}
              
              {/* KPIs recalculés à la milliseconde par le serveur */}
              <div className="g3c" style={{ gap: 8 }}>
                {selKPI ? (
                  <>
                    <div className="sb"><div className="sbl">Disponibilité</div><div className="sbv" style={{ color: selKPI.disponibilite >= 95 ? 'var(--success)' : 'var(--warning)' }}>{selKPI.disponibilite}%</div></div>
                    <div className="sb"><div className="sbl">MTBF</div><div className="sbv" style={{ color: 'var(--t900)' }}>{selKPI.mtbf}h</div></div>
                    <div className="sb"><div className="sbl">MTTR</div><div className="sbv" style={{ color: 'var(--t900)' }}>{selKPI.mttr}h</div></div>
                  </>
                ) : (
                  <div style={{ gridColumn: 'span 3', textAlign: 'center', fontSize: 12, color: 'var(--t400)', padding: '6px 0' }}>Analyse des métriques...</div>
                )}
              </div>
              
              <div className="sep" />
              <div className="ir"><span className="irl">Suivi des interventions ({selHist.length})</span></div>
              <div className="tl">
                {selHist.length === 0 && <div className="tm tsm">Aucun ordre de travail associé.</div>}
                {selHist.slice(0, 5).map(ot => (
                  <div key={ot.idOT} className="tl-i">
                    <div className={`tl-d ${ot.statut === 'closed' ? 'ds' : 'dw'}`} />
                    <div className="flex ic g6" style={{ marginBottom: 2 }}>
                      <span className="mono fw6" style={{ fontSize: 11.5 }}>{ot.idOT}</span>
                      <span className={`badge ${OT_TYPE_CLS[ot.typeOT]}`} style={{ fontSize: 10 }}>{OT_TYPE_LABEL[ot.typeOT]}</span>
                    </div>
                    <div className="ts2" style={{ fontSize: 12, lineHeight: 1.4 }}>{ot.description}</div>
                    <div className="tm" style={{ fontSize: 11, marginTop: 2 }}>Planifié le {ot.datePlanifiee} · {ot.technicienNom || 'Non affecté'}</div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Modale d'Historique Global */}
      {largeView && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setLargeView(null) }}>
          <div className="modal" style={{ maxWidth: 860 }}>
            <div className="modal-h">
              <div>
                <div style={{ fontSize: 11, color: 'var(--t400)', fontWeight: 600 }}>HISTORIQUE ARCHIVÉ</div>
                <div style={{ fontSize: 17, fontWeight: 700, marginTop: 2 }}>{largeView.eq.nom}</div>
              </div>
              <button className="cls" onClick={() => setLargeView(null)}><XIcon /></button>
            </div>
            <div className="modal-b flex fc g14">
              <div className="tw">
                <table className="table">
                  <thead><tr><th>N° OT</th><th>Nature</th><th>Statut</th><th>Planification</th><th>Technicien</th><th>Description</th></tr></thead>
                  <tbody>
                    {selHist.map(ot => (
                      <tr key={ot.idOT}>
                        <td><span className="mono">{ot.idOT}</span></td>
                        <td><span className={`badge ${OT_TYPE_CLS[ot.typeOT]}`}>{OT_TYPE_LABEL[ot.typeOT]}</span></td>
                        <td><span className={`badge ${ot.statut === 'closed' ? 'stat-success' : 'stat-warn'}`}>{ot.statut}</span></td>
                        <td>{ot.datePlanifiee}</td>
                        <td>{ot.technicienNom || 'Équipe Générale'}</td>
                        <td>{ot.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {selHist.length === 0 && <div style={{ padding: 30, textAlign: 'center', color: 'var(--t400)' }}>Aucun enregistrement trouvé pour cette machine.</div>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modale de Modification Équipement */}
      {editing && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setEditing(null) }}>
          <div className="modal">
            <div className="modal-h">
              <div>
                <div style={{ fontSize: 11, color: 'var(--t400)', fontWeight: 600 }}>RÉFÉRENTIEL COMPOSANTS</div>
                <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>Modifier une fiche machine</div>
              </div>
              <button className="cls" onClick={() => setEditing(null)}><XIcon /></button>
            </div>
            <div className="modal-b flex fc g14">
              {error && <div className="alert error">{error}</div>}
              <div className="g2c" style={{ gap: 10 }}>
                <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>ID Équipement *</label><input className="input" value={editForm.idEquipement} onChange={e => setEditForm(v => ({ ...v, idEquipement: e.target.value }))} /></div>
                <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Famille *</label><select className="input" value={editForm.type} onChange={e => setEditForm(v => ({ ...v, type: e.target.value }))}>{equipementTypes.map(type => <option key={type} value={type}>{type}</option>)}</select></div>
              </div>
              <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Désignation Nom *</label><input className="input" value={editForm.nom} onChange={e => setEditForm(v => ({ ...v, nom: e.target.value }))} /></div>
              <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Localisation *</label><input className="input" value={editForm.localisation} onChange={e => setEditForm(v => ({ ...v, localisation: e.target.value }))} /></div>
              <div className="g2c" style={{ gap: 10 }}>
                <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>État</label><select className="input" value={editForm.etat} onChange={e => setEditForm(v => ({ ...v, etat: e.target.value as Equipement['etat'] }))}><option value="operational">Opérationnel</option><option value="maintenance">Maintenance</option><option value="failure">Panne</option><option value="standby">En réserve</option></select></div>
                <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Date installation</label><input type="date" className="input" value={editForm.dateInstallation} onChange={e => setEditForm(v => ({ ...v, dateInstallation: e.target.value }))} /></div>
              </div>
              {renderEquipementExtraFields(editForm, setEditForm)}
              <div className="flex g8 mt4">
                <button className="btn btn-primary" disabled={saving} style={{ flex: 1, justifyContent: 'center' }} onClick={handleUpdateEquipement}>
                  {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
                </button>
                <button className="btn btn-secondary" onClick={() => setEditing(null)}>Annuler</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modale de Création Équipement */}
      {adding && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setAdding(false) }}>
          <div className="modal">
            <div className="modal-h">
              <div>
                <div style={{ fontSize: 11, color: 'var(--t400)', fontWeight: 600 }}>RÉFÉRENTIEL COMPOSANTS</div>
                <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>Créer une fiche machine</div>
              </div>
              <button className="cls" onClick={() => setAdding(false)}><XIcon /></button>
            </div>
            <div className="modal-b flex fc g14">
              <div className="g2c" style={{ gap: 10 }}>
                <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>ID Équipement *</label><input className="input" value={form.idEquipement} onChange={e => setForm(v => ({ ...v, idEquipement: e.target.value }))} placeholder="ex: MAC-042" /></div>
                <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Famille *</label><select className="input" value={form.type} onChange={e => setForm(v => ({ ...v, type: e.target.value }))}>{equipementTypes.map(type => <option key={type} value={type}>{type}</option>)}</select></div>
              </div>
              <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Désignation nom *</label><input className="input" value={form.nom} onChange={e => setForm(v => ({ ...v, nom: e.target.value }))} placeholder="ex: Tour numérique atelier" /></div>
              <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Localisation géographique *</label><input className="input" value={form.localisation} onChange={e => setForm(v => ({ ...v, localisation: e.target.value }))} placeholder="ex: Ligne assemblage B" /></div>
              <div className="g2c" style={{ gap: 10 }}>
                <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>État Initial</label><select className="input" value={form.etat} onChange={e => setForm(v => ({ ...v, etat: e.target.value as Equipement['etat'] }))}><option value="operational">Opérationnel</option><option value="maintenance">Maintenance</option><option value="failure">Panne Extrême</option><option value="standby">En Réserve</option></select></div>
                <div className="ir"><label className="irl" style={{ marginBottom: 4 }}>Date installation</label><input type="date" className="input" value={form.dateInstallation} onChange={e => setForm(v => ({ ...v, dateInstallation: e.target.value }))} /></div>
              </div>
              {renderEquipementExtraFields(form, setForm)}
              <div className="flex g8 mt4">
                <button className="btn btn-primary" disabled={saving} style={{ flex: 1, justifyContent: 'center' }} onClick={handleCreateEquipement}>
                  {saving ? 'Enregistrement...' : "Valider l'implantation"}
                </button>
                <button className="btn btn-secondary" onClick={() => setAdding(false)}>Annuler</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  )
}
