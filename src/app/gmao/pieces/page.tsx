'use client'

import { type Dispatch, type SetStateAction, useEffect, useState, useRef } from 'react'
import AppLayout from '@/components/AppLayout'
import { type ApiPieceDetachee, type CreatePiecePayload, gmaoApi } from '@/lib/api'
import { useRole } from '@/components/RoleContext'

type PieceFormState = CreatePiecePayload

const pieceCategories: PieceFormState['categorie'][] = ['mécanique', 'électrique', 'hydraulique', 'pneumatique', 'consommable', 'autre']

const initialForm: PieceFormState = {
  nomPiece: '',
  reference: '',
  description: '',
  categorie: 'mécanique',
  fournisseur: '',
  quantiteStock: 0,
  seuilAlerte: 5,
  seuilCritique: 2,
  stockMaximum: 0,
  emplacement: '',
  prixUnitaire: 0,
  unite: 'unité',
}

function pieceToForm(piece: ApiPieceDetachee): PieceFormState {
  return {
    nomPiece: piece.nomPiece,
    reference: piece.reference,
    description: piece.description ?? '',
    categorie: piece.categorie ?? 'mécanique',
    fournisseur: piece.fournisseur ?? '',
    quantiteStock: piece.quantiteStock,
    seuilAlerte: piece.seuilAlerte,
    seuilCritique: piece.seuilCritique ?? 2,
    stockMaximum: piece.stockMaximum ?? 0,
    emplacement: piece.emplacement ?? '',
    prixUnitaire: piece.prixUnitaire ?? 0,
    unite: piece.unite || 'unité',
  }
}

function validatePieceForm(values: PieceFormState) {
  if (!values.nomPiece.trim() || !values.reference.trim()) return 'La désignation et la référence sont obligatoires.'
  if (!values.categorie) return 'La catégorie est obligatoire.'
  if (!values.unite.trim()) return 'L’unité est obligatoire.'
  if (values.quantiteStock < 0 || values.seuilAlerte < 0 || values.seuilCritique < 0 || values.prixUnitaire < 0) return 'Les quantités et les prix doivent être positifs.'
  if (values.seuilCritique > values.seuilAlerte) return 'Le seuil critique doit être inférieur ou égal au seuil alerte.'
  if ((values.stockMaximum ?? 0) < 0) return 'Le stock maximum doit être positif.'
  return ''
}
export default function PiecesPage() {
  const { role } = useRole()
  const isTechnician = role === 'technician'

  // États principaux
  const [search, setSearch] = useState('')
  const [pieces, setPieces] = useState<ApiPieceDetachee[]>([])
  const [notifications, setNotifications] = useState<string[]>([])
  const [histories, setHistories] = useState<Record<string, Array<{ date: string; type: 'Consommation' | 'Commande'; quantite: number; observation: string }>>>({})

  // États d'interface & Modals
  const [adding, setAdding] = useState(false)
  const [editingPiece, setEditingPiece] = useState<ApiPieceDetachee | null>(null)
  const [menuPiece, setMenuPiece] = useState<string | null>(null)
  const [historyPiece, setHistoryPiece] = useState<ApiPieceDetachee | null>(null)

  // États de chargement et erreurs
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState('')
  const [error, setError] = useState('')

  // Formulaires
  const [form, setForm] = useState<PieceFormState>(initialForm)
  const [editForm, setEditForm] = useState<PieceFormState>(initialForm)

  // Réf pour fermer le menu d'options au clic extérieur
  const menuRef = useRef<HTMLDivElement | null>(null)

  // Récupération initiale des données
  useEffect(() => {
    let mounted = true
    gmaoApi.getPieces()
      .then(apiPieces => {
        if (mounted) setPieces(apiPieces)
      })
      .catch(() => {
        if (mounted) setPieces([])
      })
    return () => { mounted = false }
  }, [])

  // Fermer le menu d'actions lors d'un clic extérieur
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuPiece(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Gestion de la fermeture des modals avec la touche Échap
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setAdding(false)
        setEditingPiece(null)
        setHistoryPiece(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Filtres
  const lowStockPieces = pieces.filter(p => p.quantiteStock <= p.seuilAlerte)
  const filteredPieces = pieces.filter(p => 
    !search || 
    p.nomPiece.toLowerCase().includes(search.toLowerCase()) || 
    p.reference.toLowerCase().includes(search.toLowerCase())
  )

  // Actions : Création
  async function handleCreatePiece() {
    setError('')
    const validationError = validatePieceForm(form)
    if (validationError) {
      setError(validationError)
      return
    }

    setSaving(true)
    try {
      const created = await gmaoApi.createPiece(form)
      setPieces(items => [created, ...items])
      setAdding(false)
      setForm(initialForm)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création impossible')
    } finally {
      setSaving(false)
    }
  }

  // Actions : Édition (Ouverture)
  function openEditPiece(piece: ApiPieceDetachee) {
    setMenuPiece(null)
    setError('')
    setEditingPiece(piece)
    setEditForm(pieceToForm(piece))
  }

  // Actions : Édition (Enregistrement)
  async function handleUpdatePiece() {
    if (!editingPiece?.mongoId) {
      setError('Identifiant données manquant pour cette pièce.')
      return
    }
    setError('')
    const validationError = validatePieceForm(editForm)
    if (validationError) {
      setError(validationError)
      return
    }

    setSaving(true)
    try {
      const updated = await gmaoApi.updatePiece(editingPiece.mongoId, editForm)
      setPieces(items => items.map(item => item.mongoId === updated.mongoId || item.idPiece === updated.idPiece ? updated : item))
      if (historyPiece && (historyPiece.mongoId === updated.mongoId || historyPiece.idPiece === updated.idPiece)) {
        setHistoryPiece(updated)
      }
      setEditingPiece(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Modification impossible')
    } finally {
      setSaving(false)
    }
  }

  // Actions : Consommation Stock
  async function handleConsommer(piece: ApiPieceDetachee) {
    if (!piece.mongoId) {
      setError('Identifiant données manquant pour cette pièce.')
      return
    }
    const raw = window.prompt(`Quantité à consommer pour ${piece.nomPiece}`, '1')
    const quantite = Number(raw)
    if (!raw || !Number.isFinite(quantite) || quantite <= 0) return
    if (quantite > piece.quantiteStock) {
      setError(`Stock insuffisant : ${piece.quantiteStock} ${piece.unite} disponible(s).`)
      return
    }

    setError('')
    setMenuPiece(null)
    try {
      const updated = await gmaoApi.consommerPiece(piece.mongoId, quantite)
      setPieces(items => items.map(item => item.mongoId === updated.mongoId || item.idPiece === updated.idPiece ? updated : item))
      
      setHistories(items => ({
        ...items,
        [piece.idPiece]: [
          {
            date: new Date().toLocaleString('fr-FR'),
            type: 'Consommation',
            quantite,
            observation: `Sortie de stock : -${quantite} ${piece.unite}`,
          },
          ...(items[piece.idPiece] ?? []),
        ],
      }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Consommation impossible')
    }
  }

  // Actions : Commande / Réapprovisionnement urgent
  async function handleCommander(piece: ApiPieceDetachee) {
    if (!piece.mongoId) {
      setError('Identifiant données manquant pour cette pièce.')
      return
    }
    const raw = window.prompt(`Quantité à commander pour ${piece.nomPiece}`, String(Math.max(piece.seuilAlerte * 2, 1)))
    const quantite = Number(raw)
    if (!raw || !Number.isFinite(quantite) || quantite <= 0) return

    setError('')
    setMenuPiece(null)
    try {
      const updated = await gmaoApi.reapprovisionnerPiece(piece.mongoId, quantite)
      setPieces(items => items.map(item => item.mongoId === updated.mongoId || item.idPiece === updated.idPiece ? updated : item))
      setNotifications(items => [
        `Service achat notifié : commande de ${quantite} ${piece.unite} pour ${piece.nomPiece}.`,
        ...items,
      ])
      
      setHistories(items => ({
        ...items,
        [piece.idPiece]: [
          {
            date: new Date().toLocaleString('fr-FR'),
            type: 'Commande',
            quantite,
            observation: `Notification envoyée au service achat : +${quantite} ${piece.unite}`,
          },
          ...(items[piece.idPiece] ?? []),
        ],
      }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Commande impossible')
    }
  }

  // Actions : Affichage Historique complet (Mélange API + Local)
  async function handleOpenHistory(piece: ApiPieceDetachee) {
    setMenuPiece(null)
    try {
      if (piece.mongoId) {
        const fullPieceData = await gmaoApi.getPiece(piece.mongoId)
        setHistoryPiece(fullPieceData)
      } else {
        setHistoryPiece(piece)
      }
    } catch {
      setHistoryPiece(piece)
    }
  }

  // Actions : Suppression
  async function handleDeletePiece(piece: ApiPieceDetachee) {
    if (!piece.mongoId) {
      setError('Identifiant données manquant pour cette pièce.')
      return
    }
    if (!window.confirm(`Supprimer définitivement la pièce ${piece.nomPiece} ?`)) return

    setError('')
    setMenuPiece(null)
    setDeletingId(piece.mongoId)
    try {
      await gmaoApi.deletePiece(piece.mongoId)
      setPieces(items => items.filter(item => item.mongoId !== piece.mongoId && item.idPiece !== piece.idPiece))
      setHistories(items => {
        const next = { ...items }
        delete next[piece.idPiece]
        return next
      })
      if (historyPiece?.idPiece === piece.idPiece) setHistoryPiece(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible')
    } finally {
      setDeletingId('')
    }
  }

  function renderPieceFormFields(values: PieceFormState, setValues: Dispatch<SetStateAction<PieceFormState>>) {
    return (
      <>
        <div className="g2c" style={{ gap: 10 }}>
          <div className="ir">
            <label className="irl" style={{ marginBottom: 4 }}>Désignation *</label>
            <input className="input" value={values.nomPiece} onChange={e => setValues(v => ({ ...v, nomPiece: e.target.value }))} />
          </div>
          <div className="ir">
            <label className="irl" style={{ marginBottom: 4 }}>Référence *</label>
            <input className="input" value={values.reference} onChange={e => setValues(v => ({ ...v, reference: e.target.value }))} />
          </div>
        </div>
        <div className="ir">
          <label className="irl" style={{ marginBottom: 4 }}>Description</label>
          <textarea className="input" rows={2} value={values.description ?? ''} onChange={e => setValues(v => ({ ...v, description: e.target.value }))} />
        </div>
        <div className="g2c" style={{ gap: 10 }}>
          <div className="ir">
            <label className="irl" style={{ marginBottom: 4 }}>Catégorie *</label>
            <select className="input" value={values.categorie} onChange={e => setValues(v => ({ ...v, categorie: e.target.value as PieceFormState['categorie'] }))}>
              {pieceCategories.map(categorie => <option key={categorie} value={categorie}>{categorie}</option>)}
            </select>
          </div>
          <div className="ir">
            <label className="irl" style={{ marginBottom: 4 }}>Fournisseur</label>
            <input className="input" value={values.fournisseur ?? ''} onChange={e => setValues(v => ({ ...v, fournisseur: e.target.value }))} />
          </div>
        </div>
        <div className="g3c" style={{ gap: 10 }}>
          <div className="ir">
            <label className="irl" style={{ marginBottom: 4 }}>Stock</label>
            <input type="number" min={0} className="input" value={values.quantiteStock} onChange={e => setValues(v => ({ ...v, quantiteStock: Number(e.target.value) }))} />
          </div>
          <div className="ir">
            <label className="irl" style={{ marginBottom: 4 }}>Seuil alerte</label>
            <input type="number" min={0} className="input" value={values.seuilAlerte} onChange={e => setValues(v => ({ ...v, seuilAlerte: Number(e.target.value) }))} />
          </div>
          <div className="ir">
            <label className="irl" style={{ marginBottom: 4 }}>Seuil critique</label>
            <input type="number" min={0} className="input" value={values.seuilCritique} onChange={e => setValues(v => ({ ...v, seuilCritique: Number(e.target.value) }))} />
          </div>
        </div>
        <div className="g3c" style={{ gap: 10 }}>
          <div className="ir">
            <label className="irl" style={{ marginBottom: 4 }}>Stock maximum</label>
            <input type="number" min={0} className="input" value={values.stockMaximum ?? 0} onChange={e => setValues(v => ({ ...v, stockMaximum: Number(e.target.value) }))} />
          </div>
          <div className="ir">
            <label className="irl" style={{ marginBottom: 4 }}>Prix unitaire</label>
            <input type="number" min={0} className="input" value={values.prixUnitaire} onChange={e => setValues(v => ({ ...v, prixUnitaire: Number(e.target.value) }))} />
          </div>
          <div className="ir">
            <label className="irl" style={{ marginBottom: 4 }}>Unité</label>
            <input className="input" value={values.unite} onChange={e => setValues(v => ({ ...v, unite: e.target.value }))} />
          </div>
        </div>
        <div className="ir">
          <label className="irl" style={{ marginBottom: 4 }}>Emplacement</label>
          <input className="input" value={values.emplacement ?? ''} onChange={e => setValues(v => ({ ...v, emplacement: e.target.value }))} />
        </div>
      </>
    )
  }

  const historyRows = historyPiece
    ? [
        ...(historyPiece.historique ?? []).map(h => ({
          date: h.date,
          type: h.type === 'commande' ? 'Commande' as const : 'Consommation' as const,
          quantite: h.quantite,
          observation: h.observation || (h.technicienNom ? `Technicien : ${h.technicienNom}` : '-'),
        })),
        ...(histories[historyPiece.idPiece] ?? []),
      ]
    : []

  return (
    <AppLayout>
      {/* Header */}
      <div className="ph flex ic jb">
        <div><h1>Pièces Détachées</h1></div>
        {!isTechnician && (
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            + Ajouter une pièce
          </button>
        )}
      </div>

      {/* Alertes Erreurs */}
      {error && <div className="ab ab-3" style={{ marginBottom: 14, padding: '10px 14px' }}>{error}</div>}

      {/* Alertes Achats */}
      {!isTechnician && notifications.length > 0 && (
        <div className="ab ab-1" style={{ marginBottom: 14, padding: '10px 14px' }}>
          <div style={{ flex: 1 }}>
            <div className="fw7" style={{ fontSize: 13 }}>Notification service achat</div>
            <div style={{ fontSize: 12.5, color: 'var(--t500)', marginTop: 2 }}>{notifications[0]}</div>
          </div>
        </div>
      )}

      {/* Alertes Stocks Critiques */}
      {!isTechnician && lowStockPieces.length > 0 && (
        <div className="flex fc g8" style={{ marginBottom: 16 }}>
          {lowStockPieces.map(p => (
            <div key={p.idPiece} className="ab ab-3" style={{ padding: '10px 14px' }}>
              <span style={{ fontSize: 18 }}>📦</span>
              <div style={{ flex: 1 }}>
                <span className="fw7" style={{ fontSize: 13, color: 'var(--danger-t)' }}>{p.nomPiece}</span>
                <span style={{ fontSize: 12.5, color: '#B91C1C', marginLeft: 8 }}>
                  Stock critique : {p.quantiteStock} {p.unite} (min : {p.seuilAlerte})
                </span>
              </div>
              <button className="btn btn-danger btn-sm" onClick={() => handleCommander(p)}>
                Commander d'urgence
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Barre de Recherche */}
      <div style={{ marginBottom: 14 }}>
        <input 
          className="input" 
          style={{ width: 280 }} 
          placeholder="Rechercher référence ou désignation…" 
          value={search} 
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Liste Principale / Tableau */}
      <div className="card">
        <div className="tw">
          <table className="table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Désignation</th>
                <th>Catégorie</th>
                <th>Stock actuel</th>
                {!isTechnician && <th>Seuil alerte</th>}
                {!isTechnician && <th>Statut</th>}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPieces.map(p => {
                const isStockOk = p.quantiteStock > p.seuilAlerte
                const stockReference = p.stockMaximum && p.stockMaximum > 0 ? p.stockMaximum : Math.max(p.seuilAlerte * 3, 1)
                const stockBarPercentage = Math.min(100, Math.round((p.quantiteStock / stockReference) * 100))
                
                return (
                  <tr key={p.idPiece}>
                    <td><span className="mono fw5" style={{ fontSize: 11.5, color: 'var(--t400)' }}>{p.reference}</span></td>
                    <td className="fw6" style={{ fontSize: 13 }}>{p.nomPiece}</td>
                    <td className="ts2">{p.categorie}</td>
                    <td>
                      <div className="flex ic g10">
                        <div className="prog" style={{ width: 80 }}>
                          <div className={`pf ${isStockOk ? 'pf-g' : 'pf-r'}`} style={{ width: `${stockBarPercentage}%` }} />
                        </div>
                        <span style={{ fontWeight: 700, fontSize: 13, color: isStockOk ? 'var(--success)' : 'var(--danger)' }}>
                          {p.quantiteStock} {p.unite}
                        </span>
                      </div>
                    </td>
                    {!isTechnician && <td className="ts2">{p.seuilAlerte} {p.unite}</td>}
                    {!isTechnician && (
                      <td>
                        <span className={`badge ${isStockOk ? 'badge-success' : 'badge-danger'}`}>
                          {isStockOk ? 'Normal' : 'Stock bas'}
                        </span>
                      </td>
                    )}
                    <td>
                      {isTechnician ? (
                        <button className="btn btn-primary btn-sm" onClick={() => handleConsommer(p)}>
                          Consommer
                        </button>
                      ) : (
                        <div style={{ position: 'relative' }} ref={menuPiece === p.idPiece ? menuRef : null}>
                          <button
                            className="btn btn-ghost btn-icon btn-sm"
                            aria-label="Options pièce"
                            onClick={() => setMenuPiece(current => current === p.idPiece ? null : p.idPiece)}
                          >
                            ...
                          </button>
                          {menuPiece === p.idPiece && (
                            <div className="card" style={{ position: 'absolute', right: 0, top: 30, width: 155, zIndex: 20, padding: 4, boxShadow: 'var(--sh-lg)' }}>
                              <button className="nav-a" style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left' }} onClick={() => handleConsommer(p)}>
                                Consommer
                              </button>
                              <button className="nav-a" style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left' }} onClick={() => handleCommander(p)}>
                                Commander
                              </button>
                              <button className="nav-a" style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left' }} onClick={() => openEditPiece(p)}>
                                Modifier
                              </button>
                              <button className="nav-a" style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left' }} onClick={() => handleOpenHistory(p)}>
                                Historique
                              </button>
                              <button 
                                className="nav-a" 
                                style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left', color: 'var(--danger)' }} 
                                disabled={deletingId === p.mongoId} 
                                onClick={() => handleDeletePiece(p)}
                              >
                                {deletingId === p.mongoId ? 'Suppression...' : 'Supprimer'}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {filteredPieces.length === 0 && (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--t400)' }}>
              <div style={{ fontSize: 28 }}>🔍</div>
              <div className="fw5 mt8">Aucune pièce trouvée</div>
            </div>
          )}
        </div>
      </div>

      {/* Modal : Historique des Mouvements */}
      {historyPiece && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setHistoryPiece(null) }}>
          <div className="modal" style={{ maxWidth: 760 }}>
            <div className="modal-h">
              <div>
                <div style={{ fontSize: 11, color: 'var(--t400)', fontWeight: 600 }}>HISTORIQUE PIÈCE</div>
                <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>{historyPiece.nomPiece}</div>
              </div>
              <button className="cls" onClick={() => setHistoryPiece(null)}>×</button>
            </div>
            <div className="modal-b flex fc g14">
              <div className="g3c" style={{ gap: 10 }}>
                <div className="sb"><div className="sbl">Référence</div><div className="sbv" style={{ fontSize: 13 }}>{historyPiece.reference}</div></div>
                <div className="sb"><div className="sbl">Stock actuel</div><div className="sbv">{historyPiece.quantiteStock}</div></div>
                <div className="sb"><div className="sbl">Seuil alerte</div><div className="sbv">{historyPiece.seuilAlerte}</div></div>
              </div>
              <div className="tw">
                <table className="table">
                  <thead>
                    <tr><th>Date</th><th>Mouvement</th><th>Quantité</th><th>Observation</th></tr>
                  </thead>
                  <tbody>
                    {historyRows.map((h, i) => (
                      <tr key={i}>
                        <td>{h.date}</td>
                        <td>
                          <span className={`badge ${h.type === 'Commande' ? 'badge-info' : 'badge-warning'}`}>
                            {h.type}
                          </span>
                        </td>
                        <td>{h.quantite} {historyPiece.unite}</td>
                        <td>{h.observation}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {historyRows.length === 0 && (
                  <div style={{ padding: 30, textAlign: 'center', color: 'var(--t400)' }}>
                    Aucun mouvement enregistré pour cette pièce.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal : Modification */}
      {editingPiece && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setEditingPiece(null) }}>
          <div className="modal">
            <div className="modal-h">
              <div>
                <div style={{ fontSize: 11, color: 'var(--t400)', fontWeight: 600 }}>PIÈCE</div>
                <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>Modifier une pièce</div>
              </div>
              <button className="cls" onClick={() => setEditingPiece(null)}>×</button>
            </div>
            <div className="modal-b flex fc g14">
              {error && <div className="ab ab-3" style={{ padding: '10px 14px' }}>{error}</div>}
              {renderPieceFormFields(editForm, setEditForm)}
              <div className="flex g8 mt4">
                <button className="btn btn-primary" disabled={saving} style={{ flex: 1, justifyContent: 'center' }} onClick={handleUpdatePiece}>
                  {saving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
                <button className="btn btn-secondary" onClick={() => setEditingPiece(null)}>Annuler</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal : Création */}
      {adding && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setAdding(false) }}>
          <div className="modal">
            <div className="modal-h">
              <div>
                <div style={{ fontSize: 11, color: 'var(--t400)', fontWeight: 600 }}>PIÈCE</div>
                <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>Ajouter une pièce</div>
              </div>
              <button className="cls" onClick={() => setAdding(false)}>×</button>
            </div>
            <div className="modal-b flex fc g14">
              {error && <div className="ab ab-3" style={{ padding: '10px 14px' }}>{error}</div>}
              {renderPieceFormFields(form, setForm)}
              <div className="flex g8 mt4">
                <button className="btn btn-primary" disabled={saving} style={{ flex: 1, justifyContent: 'center' }} onClick={handleCreatePiece}>
                  {saving ? 'Création...' : 'Créer pièce'}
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