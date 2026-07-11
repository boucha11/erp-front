'use client'
import { useEffect, useState } from 'react'
import AppLayout from '@/components/AppLayout'
import { fmtTime, type OTStatus, OT_TYPE_CLS, OT_TYPE_LABEL, PRIO_LABEL, STAT_CLS, STAT_LABEL } from '@/data/gmao'
import { type ApiEquipement, type ApiOrdreTravail, type ApiUser, gmaoApi } from '@/lib/api'

type OTFormState = {
  equipement: string
  typeOT: string
  priorite: string
  description: string
  datePlanifiee: string
  tempsEstime: number
  technicien: string
}

type OTFormErrors = Partial<Record<keyof OTFormState, string>>

function validateOTForm(values: OTFormState): OTFormErrors {
  const errors: OTFormErrors = {}
  if (!values.equipement) errors.equipement = 'Équipement obligatoire.'
  if (!values.typeOT) errors.typeOT = 'Type obligatoire.'
  if (!values.priorite) errors.priorite = 'Priorité obligatoire.'
  if (!values.description.trim()) errors.description = 'Description obligatoire.'
  if (values.description.trim().length < 5) errors.description = 'Description trop courte.'
  if (!values.datePlanifiee) errors.datePlanifiee = 'Date obligatoire.'
  const minutes = Number(values.tempsEstime)
  if (!Number.isFinite(minutes) || minutes < 1) errors.tempsEstime = 'Durée positive obligatoire.'
  return errors
}

function FieldError({ message }: { message?: string }) {
  return message ? <div style={{fontSize:11,color:'var(--danger)',marginTop:4}}>{message}</div> : null
}

function XIcon(){ return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg> }
function EyeIcon(){ return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg> }
function MoreIcon(){ return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg> }
function PencilIcon(){ return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg> }
function TrashIcon(){ return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg> }

function Detail({
  ot,
  onClose,
  onDemarrer,
  onCloturer,
  onEscalader,
  working,
  techniciens,
}:{
  ot:ApiOrdreTravail
  onClose:()=>void
  onDemarrer:(ot:ApiOrdreTravail)=>void
  onCloturer:(ot:ApiOrdreTravail)=>void
  onEscalader:(ot:ApiOrdreTravail)=>void
  working:boolean
  techniciens:ApiUser[]
}) {
  const tech = techniciens.find(t=>t._id===ot.technicienId)
  const equipementLabel = ot.equipementNom || ot.equipementId || 'Équipement inconnu'
  return (
    <aside className="card detail">
      <div className="ch">
        <div>
          <div className="mono tm" style={{fontSize:10.5}}>{ot.idOT}</div>
          <div style={{fontWeight:700,fontSize:15,marginTop:2}}>{ot.equipementNom}</div>
        </div>
        <button className="cls" onClick={onClose}><XIcon/></button>
      </div>
      <div className="cp flex fc g14">
        <div className="flex g6 fw">
          <span className={`badge ${OT_TYPE_CLS[ot.typeOT]}`}>{OT_TYPE_LABEL[ot.typeOT]}</span>
          <span className={`badge badge-${ot.priorite}`}>{PRIO_LABEL[ot.priorite]}</span>
          <span className={`badge ${STAT_CLS[ot.statut]}`}>{STAT_LABEL[ot.statut]}</span>
        </div>
        <div className="ir"><span className="irl">Équipement</span><span className="irv">{equipementLabel}</span></div>
        <div className="ir"><span className="irl">Description</span><span style={{fontSize:13,color:'var(--t500)',lineHeight:1.55}}>{ot.description}</span></div>
        {ot.declencheurIA&&<div style={{background:'var(--info-l)',border:'1px solid #BFDBFE',borderRadius:8,padding:'10px 12px'}}><div style={{fontSize:10.5,fontWeight:600,color:'var(--info-t)',marginBottom:2}}>Déclencheur seuil IoT</div><div style={{fontSize:12.5,color:'var(--info-t)'}}>{ot.declencheurIA}</div></div>}
        <div className="g2c" style={{gap:8}}>
          {[{l:'Créé le',v:ot.dateCreation},{l:'Planifié le',v:ot.datePlanifiee},{l:'Durée estimée',v:fmtTime(ot.tempsEstime)},...(ot.tempsReel?[{l:'Durée réelle',v:fmtTime(ot.tempsReel)}]:[])].map(s=>(
            <div key={s.l} className="sb"><div className="sbl">{s.l}</div><div className="sbv" style={{fontSize:13}}>{s.v}</div></div>
          ))}
        </div>
        <div className="ir">
          <span className="irl">Technicien</span>
          {tech?(
            <div className="flex ic g10 mt6">
              <div className="avatar" style={{width:32,height:32,background:tech.color,fontSize:11}}>{tech.initiales}</div>
              <div><div className="fw6" style={{fontSize:13}}>{tech.prenom} {tech.nom}</div><div style={{fontSize:11.5,color:'var(--t400)'}}>{tech.specialite}</div></div>
            </div>
          ):(
            <select className="input mt6" style={{fontSize:12.5}}>
              <option value="">— Sélectionner —</option>
              {techniciens.filter(t=>t.disponibilite).map(t=><option key={t._id}>{t.prenom} {t.nom} ({t.charge??0}%)</option>)}
            </select>
          )}
        </div>
        {ot.causePanne&&<div style={{background:'var(--warning-l)',borderRadius:8,padding:'10px 12px',border:'1px solid #FDE68A'}}><div style={{fontSize:10.5,fontWeight:600,color:'var(--warning-t)',marginBottom:2}}>Cause racine</div><div style={{fontSize:13,color:'var(--warning-t)'}}>{ot.causePanne}</div></div>}
        {ot.piecesCons&&ot.piecesCons.length>0&&(
          <div className="ir"><span className="irl">Pièces consommées</span><div className="flex fw g4 mt6">{ot.piecesCons.map(p=><span key={p} className="chip">{p}</span>)}</div></div>
        )}
        <div className="flex fc g6">
          {ot.statut!=='closed'?(
            <><button className="btn btn-primary w100" disabled={working} style={{justifyContent:'center'}} onClick={()=>ot.statut==='in_progress'?onCloturer(ot):onDemarrer(ot)}>{working?'Traitement...':ot.statut==='in_progress'?'Clôturer':'Démarrer'}</button>
            <button className="btn btn-danger btn-sm w100" disabled={working} style={{justifyContent:'center'}} onClick={()=>onEscalader(ot)}>Escalader</button></>
          ):<div className="badge badge-success" style={{justifyContent:'center',padding:9,borderRadius:8}}>Clôturé le {ot.dateCloture}</div>}
        </div>
      </div>
    </aside>
  )
}

export default function OTPage() {
  const [filter, setFilter] = useState<'all'|OTStatus>('all')
  const [search, setSearch] = useState('')
  const [sel, setSel]       = useState<ApiOrdreTravail|null>(null)
  const [newOT, setNewOT]   = useState(false)
  const [ordresTravail, setOrdresTravail] = useState<ApiOrdreTravail[]>([])
  const [equipements, setEquipements] = useState<ApiEquipement[]>([])
  const [techniciens, setTechniciens] = useState<ApiUser[]>([])
  const [workingId, setWorkingId] = useState('')
  const [error, setError] = useState('')
  const [menuOpenId, setMenuOpenId] = useState<string|null>(null)
  const [deletingId, setDeletingId] = useState('')
  const [editOT, setEditOT] = useState<ApiOrdreTravail|null>(null)
  const [editForm, setEditForm] = useState<OTFormState>({
    equipement: '',
    typeOT: 'corrective',
    priorite: 'normal',
    description: '',
    datePlanifiee: new Date().toISOString().split('T')[0],
    tempsEstime: 120,
    technicien: '',
  })
  const [form, setForm] = useState<OTFormState>({
    equipement: '',
    typeOT: 'corrective',
    priorite: 'normal',
    description: '',
    datePlanifiee: new Date().toISOString().split('T')[0],
    tempsEstime: 120,
    technicien: '',
  })

  useEffect(() => {
    let mounted = true

    gmaoApi.getOrdresTravail().then(apiOrdresTravail => {
      return gmaoApi.getEquipements().then(apiEquipementsResult => {
        return gmaoApi.getTechniciens().then(apiTechniciens => {
          if (!mounted) return
          const apiEquipements = apiEquipementsResult.data
          const params = new URLSearchParams(window.location.search)
          const openCreate = params.get('openCreate') === '1'
          const urgent = params.get('urgent') === '1'
          const requestedEquipement = params.get('equipement') || ''
          const requestedCode = params.get('equipementCode') || ''
          const matchedEquipement = apiEquipements.find((eq: ApiEquipement) => eq.mongoId === requestedEquipement || eq.idEquipement === requestedCode)

          setOrdresTravail(apiOrdresTravail)
          setEquipements(apiEquipements)
          setTechniciens(apiTechniciens)
          setForm(current => ({
            ...current,
            equipement: matchedEquipement?.mongoId || current.equipement || apiEquipements[0]?.mongoId || '',
            typeOT: urgent ? 'corrective' : current.typeOT,
            priorite: urgent ? 'critical' : current.priorite,
            description: urgent && !current.description ? 'Maintenance urgente demandée par technicien' : current.description,
          }))
          if (openCreate) setNewOT(true)
        })
      })
    })
    .catch(() => {
      if (!mounted) return
      setOrdresTravail([])
      setEquipements([])
    })

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!menuOpenId) return
    function handleClick(e: MouseEvent) {
      if (!(e.target instanceof Element) || !e.target.closest('.ot-menu-wrap')) {
        setMenuOpenId(null)
      }
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [menuOpenId])

  const formErrors = validateOTForm(form)
  const editErrors = validateOTForm(editForm)
  const formValid = Object.keys(formErrors).length === 0
  const editValid = Object.keys(editErrors).length === 0

  const counts = {all:ordresTravail.length,open:ordresTravail.filter(o=>o.statut==='open').length,in_progress:ordresTravail.filter(o=>o.statut==='in_progress').length,planned:ordresTravail.filter(o=>o.statut==='planned').length,closed:ordresTravail.filter(o=>o.statut==='closed').length}
  const list = ordresTravail.filter(ot=>{
    if(filter!=='all'&&ot.statut!==filter) return false
    if(search){const q=search.toLowerCase();return ot.equipementNom.toLowerCase().includes(q)||ot.idOT.toLowerCase().includes(q)}
    return true
  })

  function replaceOT(updated: ApiOrdreTravail) {
    setOrdresTravail(items => items.map(item => item.mongoId === updated.mongoId || item.idOT === updated.idOT ? updated : item))
    setSel(current => current && (current.mongoId === updated.mongoId || current.idOT === updated.idOT) ? updated : current)
  }

  async function handleCreateOT() {
    setError('')
    const equipementId = form.equipement || equipements[0]?.mongoId
    if (!equipementId) {
      setError('Aucun équipement disponible. Rechargez la page après connexion.')
      return
    }
    if (!form.description.trim()) {
      setError('La description est obligatoire.')
      return
    }

    setWorkingId('new')
    try {
      const created = await gmaoApi.createOrdreTravail({
        titre: form.description.trim().slice(0, 80),
        description: form.description.trim(),
        equipement: equipementId,
        technicien: form.technicien || undefined,
        typeOT: form.typeOT as 'corrective' | 'preventive' | 'predictive' | 'regulatory',
        priorite: form.priorite as 'critical' | 'high' | 'normal' | 'low',
        datePlanifiee: form.datePlanifiee,
        tempsEstime: Number(form.tempsEstime) || 60,
      })
      setOrdresTravail(items => [created, ...items])
      setSel(created)
      setNewOT(false)
      setForm(current => ({ ...current, description: '', tempsEstime: 120 }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création impossible')
    } finally {
      setWorkingId('')
    }
  }

  async function handleDemarrer(ot: ApiOrdreTravail) {
    if (!ot.mongoId) return setError('Identifiant de données manquant pour cet OT.')
    setWorkingId(ot.mongoId)
    setError('')
    try {
      replaceOT(await gmaoApi.demarrerOrdreTravail(ot.mongoId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Démarrage impossible')
    } finally {
      setWorkingId('')
    }
  }

  async function handleCloturer(ot: ApiOrdreTravail) {
    if (!ot.mongoId) return setError('Identifiant de données manquant pour cet OT.')
    setWorkingId(ot.mongoId)
    setError('')
    try {
      replaceOT(await gmaoApi.cloturerOrdreTravail(ot.mongoId, {
        resultat: 'resolved',
        travailRealise: 'Intervention terminée depuis l’interface Gestion maintenance.',
        tempsReel: ot.tempsEstime,
      }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Clôture impossible')
    } finally {
      setWorkingId('')
    }
  }

  async function handleEscalader(ot: ApiOrdreTravail) {
    if (!ot.mongoId) return setError('Identifiant de données manquant pour cet OT.')
    const motif = window.prompt('Motif de l’escalade', 'Blocage intervention')
    if (!motif) return
    setWorkingId(ot.mongoId)
    setError('')
    try {
      replaceOT(await gmaoApi.escaladerOrdreTravail(ot.mongoId, motif))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Escalade impossible')
    } finally {
      setWorkingId('')
    }
  }

  function openEdit(ot: ApiOrdreTravail) {
    setMenuOpenId(null)
    setError('')
    setEditOT(ot)
    setEditForm({
      equipement: equipements.find(e=>e.idEquipement===ot.equipementId)?.mongoId || '',
      typeOT: ot.typeOT,
      priorite: ot.priorite,
      description: ot.description,
      datePlanifiee: ot.datePlanifiee,
      tempsEstime: ot.tempsEstime,
      technicien: ot.technicienId || '',
    })
  }

  async function handleUpdateOT() {
    if (!editOT?.mongoId) return setError('Identifiant de données manquant pour cet OT.')
    const validation = validateOTForm(editForm)
    if (Object.keys(validation).length > 0) {
      setError('Veuillez corriger les champs obligatoires.')
      return
    }

    setWorkingId(editOT.mongoId)
    setError('')
    try {
      const updated = await gmaoApi.updateOrdreTravail(editOT.mongoId, {
        titre: editForm.description.trim().slice(0, 80),
        description: editForm.description.trim(),
        equipement: editForm.equipement || undefined,
        technicien: editForm.technicien || undefined,
        typeOT: editForm.typeOT as 'corrective' | 'preventive' | 'predictive' | 'regulatory',
        priorite: editForm.priorite as 'critical' | 'high' | 'normal' | 'low',
        datePlanifiee: editForm.datePlanifiee,
        tempsEstime: Number(editForm.tempsEstime) || 60,
      })
      replaceOT(updated)
      setEditOT(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mise à jour impossible')
    } finally {
      setWorkingId('')
    }
  }

  async function handleDeleteOT(ot: ApiOrdreTravail) {
    if (!ot.mongoId) return setError('Identifiant de données manquant pour cet OT.')
    if (!window.confirm(`Supprimer l'OT ${ot.idOT} ? Cette action est irréversible.`)) return

    setMenuOpenId(null)
    setDeletingId(ot.mongoId)
    setError('')
    try {
      await gmaoApi.deleteOrdreTravail(ot.mongoId)
      setOrdresTravail(items => items.filter(item => item.mongoId !== ot.mongoId))
      setSel(current => current?.mongoId === ot.mongoId ? null : current)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible')
    } finally {
      setDeletingId('')
    }
  }

  return (
    <AppLayout>
      <div className="ph flex ic jb">
        <div><h1>Ordres de travail</h1><p>Créer, filtrer, prioriser et clôturer les interventions de maintenance</p></div>
        <button className="btn btn-primary" onClick={()=>setNewOT(true)}>+ Nouvel OT</button>
      </div>
      {error&&<div className="ab ab-3" style={{marginBottom:14,padding:'10px 14px'}}>{error}</div>}
      <div className="flex ic g12 fw" style={{marginBottom:14}}>
        <div className="tabs">
          {([['all','Tous'],['open','Ouverts'],['in_progress','En cours'],['planned','Planifiés'],['closed','Clôturés']] as const).map(([v,l])=>(
            <button key={v} className={`tab${filter===v?' active':''}`} onClick={()=>setFilter(v)}>{l} ({counts[v]??0})</button>
          ))}
        </div>
        <input className="input" style={{width:220}} placeholder="Rechercher N° OT ou équipement…" value={search} onChange={e=>setSearch(e.target.value)}/>
      </div>
      <div className="flex g16 ia">
        <div className="card" style={{flex:1,minWidth:0}}>
          <div className="tw">
            <table className="table">
              <thead><tr><th>N° OT</th><th>Équipement</th><th>Type</th><th>Priorité</th><th>Technicien</th><th>Planifié</th><th>Statut</th><th>Durée</th><th></th></tr></thead>
              <tbody>
                {list.map(ot=>(
                  <tr key={ot.idOT} className={sel?.idOT===ot.idOT?'row-sel':''} style={{cursor:'pointer'}} onClick={()=>setSel(s=>s?.idOT===ot.idOT?null:ot)}>
                    <td><span className="mono fw5" style={{fontSize:11.5,color:'var(--t400)'}}>{ot.idOT}</span></td>
                    <td><div className="fw6" style={{fontSize:13}}>{ot.equipementNom}</div><div className="trunc ts2" style={{fontSize:11.5,maxWidth:180}}>{ot.description.slice(0,48)}…</div></td>
                    <td><span className={`badge ${OT_TYPE_CLS[ot.typeOT]}`}>{OT_TYPE_LABEL[ot.typeOT]}</span></td>
                    <td><span className={`badge badge-${ot.priorite}`}>{PRIO_LABEL[ot.priorite]}</span></td>
                    <td>{ot.technicienNom?(<div className="flex ic g6"><div className="avatar" style={{width:24,height:24,background:techniciens.find(t=>t._id===ot.technicienId)?.color??'#64748B',fontSize:9}}>{ot.technicienNom.split(' ').map(n=>n[0]).join('').slice(0,2)}</div><span style={{fontSize:12.5}}>{ot.technicienNom.split(' ')[0]}</span></div>):<span className="tm tsm">Non affecté</span>}</td>
                    <td style={{fontSize:12.5,color:'var(--t500)'}}>{ot.datePlanifiee}</td>
                    <td><span className={`badge ${STAT_CLS[ot.statut]}`}>{STAT_LABEL[ot.statut]}</span></td>
                    <td style={{fontSize:12.5,color:'var(--t500)'}}>{fmtTime(ot.tempsEstime)}</td>
                    <td onClick={e=>e.stopPropagation()} style={{position:'relative'}}>
                      <div className="flex ic g4 ot-menu-wrap" style={{position:'relative'}}>
                        <button className="btn btn-ghost btn-icon btn-sm" onClick={()=>setSel(ot)}><EyeIcon/></button>
                        <button className="btn btn-ghost btn-icon btn-sm" onClick={()=>setMenuOpenId(id=>id===ot.idOT?null:ot.idOT)}><MoreIcon/></button>
                        {menuOpenId===ot.idOT&&(
                          <div className="card" style={{position:'absolute',right:0,top:'calc(100% + 4px)',zIndex:30,minWidth:150,padding:4,boxShadow:'0 8px 24px rgba(0,0,0,.12)'}}>
                            <button className="btn btn-ghost btn-sm w100" style={{justifyContent:'flex-start',gap:8}} onClick={()=>openEdit(ot)}><PencilIcon/> Modifier</button>
                            <button className="btn btn-ghost btn-sm w100" style={{justifyContent:'flex-start',gap:8,color:'#DC2626'}} disabled={deletingId===ot.mongoId} onClick={()=>handleDeleteOT(ot)}><TrashIcon/> {deletingId===ot.mongoId?'Suppression…':'Supprimer'}</button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {list.length===0&&<div style={{textAlign:'center',padding:48,color:'var(--t400)'}}><div className="fw5 mt8">Aucun OT trouvé</div></div>}
          </div>
        </div>
        {sel&&<Detail ot={sel} onClose={()=>setSel(null)} onDemarrer={handleDemarrer} onCloturer={handleCloturer} onEscalader={handleEscalader} working={workingId===(sel.mongoId??'')} techniciens={techniciens}/>}
      </div>

      {newOT&&(
        <div className="modal-bg" onClick={e=>{if(e.target===e.currentTarget)setNewOT(false)}}>
          <div className="modal">
            <div className="modal-h"><div><div style={{fontSize:11,color:'var(--t400)',fontWeight:600}}>Gestion maintenance</div><div style={{fontSize:16,fontWeight:700,marginTop:2}}>Créer un Ordre de Travail</div></div><button className="cls" onClick={()=>setNewOT(false)}><XIcon/></button></div>
            <div className="modal-b flex fc g14">
              <div className="ir"><label className="irl" style={{marginBottom:4}}>Équipement *</label><select className="input" value={form.equipement} onChange={e=>setForm(v=>({...v,equipement:e.target.value}))}>{equipements.map(e=><option key={e.idEquipement} value={e.mongoId??''}>{e.nom} – {e.localisation}</option>)}</select></div>
              <div className="g2c" style={{gap:10}}>
                <div className="ir"><label className="irl" style={{marginBottom:4}}>Type OT *</label><select className="input" value={form.typeOT} onChange={e=>setForm(v=>({...v,typeOT:e.target.value}))}><option value="corrective">Corrective</option><option value="preventive">Préventive</option><option value="predictive">Prédictive</option><option value="regulatory">Réglementaire</option></select></div>
                <div className="ir"><label className="irl" style={{marginBottom:4}}>Priorité *</label><select className="input" value={form.priorite} onChange={e=>setForm(v=>({...v,priorite:e.target.value}))}><option value="normal">Normale</option><option value="high">Élevée</option><option value="critical">Critique</option><option value="low">Faible</option></select></div>
              </div>
              <div className="ir"><label className="irl" style={{marginBottom:4}}>Description *</label><textarea className="input" rows={3} placeholder="Décrire les travaux…" value={form.description} onChange={e=>setForm(v=>({...v,description:e.target.value}))}/><FieldError message={formErrors.description}/></div>
              <div className="g2c" style={{gap:10}}>
                <div className="ir"><label className="irl" style={{marginBottom:4}}>Date planifiée</label><input type="date" className="input" value={form.datePlanifiee} onChange={e=>setForm(v=>({...v,datePlanifiee:e.target.value}))}/></div>
                <div className="ir"><label className="irl" style={{marginBottom:4}}>Durée (min)</label><input type="number" className="input" value={form.tempsEstime} onChange={e=>setForm(v=>({...v,tempsEstime:Number(e.target.value)}))}/><FieldError message={formErrors.tempsEstime}/></div>
              </div>
              <div className="ir"><label className="irl" style={{marginBottom:4}}>Technicien</label><select className="input" value={form.technicien} onChange={e=>setForm(v=>({...v,technicien:e.target.value}))}><option value="">Non affecté</option>{techniciens.map(t=><option key={t._id} value={t._id} disabled={!t.disponibilite}>{t.prenom} {t.nom} - {t.disponibilite?`${t.charge??0}% chargé`:'indisponible'}</option>)}</select></div>
              <div className="flex g8 mt4"><button className="btn btn-primary" disabled={workingId==='new' || !formValid} style={{flex:1,justifyContent:'center'}} onClick={handleCreateOT}>{workingId==='new'?'Création...':'Créer OT'}</button><button className="btn btn-secondary" onClick={()=>setNewOT(false)}>Annuler</button></div>
            </div>
          </div>
        </div>
      )}

      {editOT&&(
        <div className="modal-bg" onClick={e=>{if(e.target===e.currentTarget)setEditOT(null)}}>
          <div className="modal">
            <div className="modal-h"><div><div style={{fontSize:11,color:'var(--t400)',fontWeight:600}}>Gestion maintenance</div><div style={{fontSize:16,fontWeight:700,marginTop:2}}>Modifier l’OT {editOT.idOT}</div></div><button className="cls" onClick={()=>setEditOT(null)}><XIcon/></button></div>
            <div className="modal-b flex fc g14">
              <div className="ir"><label className="irl" style={{marginBottom:4}}>Équipement *</label><select className="input" value={editForm.equipement} onChange={e=>setEditForm(v=>({...v,equipement:e.target.value}))}>{equipements.map(e=><option key={e.idEquipement} value={e.mongoId??''}>{e.nom} – {e.localisation}</option>)}</select></div>
              <div className="g2c" style={{gap:10}}>
                <div className="ir"><label className="irl" style={{marginBottom:4}}>Type OT *</label><select className="input" value={editForm.typeOT} onChange={e=>setEditForm(v=>({...v,typeOT:e.target.value}))}><option value="corrective">Corrective</option><option value="preventive">Préventive</option><option value="predictive">Prédictive</option><option value="regulatory">Réglementaire</option></select></div>
                <div className="ir"><label className="irl" style={{marginBottom:4}}>Priorité *</label><select className="input" value={editForm.priorite} onChange={e=>setEditForm(v=>({...v,priorite:e.target.value}))}><option value="normal">Normale</option><option value="high">Élevée</option><option value="critical">Critique</option><option value="low">Faible</option></select></div>
              </div>
              <div className="ir"><label className="irl" style={{marginBottom:4}}>Description *</label><textarea className="input" rows={3} placeholder="Décrire les travaux…" value={editForm.description} onChange={e=>setEditForm(v=>({...v,description:e.target.value}))}/><FieldError message={editErrors.description}/></div>
              <div className="g2c" style={{gap:10}}>
                <div className="ir"><label className="irl" style={{marginBottom:4}}>Date planifiée</label><input type="date" className="input" value={editForm.datePlanifiee} onChange={e=>setEditForm(v=>({...v,datePlanifiee:e.target.value}))}/></div>
                <div className="ir"><label className="irl" style={{marginBottom:4}}>Durée (min)</label><input type="number" className="input" value={editForm.tempsEstime} onChange={e=>setEditForm(v=>({...v,tempsEstime:Number(e.target.value)}))}/><FieldError message={editErrors.tempsEstime}/></div>
              </div>
              <div className="ir"><label className="irl" style={{marginBottom:4}}>Technicien</label><select className="input" value={editForm.technicien} onChange={e=>setEditForm(v=>({...v,technicien:e.target.value}))}><option value="">Non affecté</option>{techniciens.map(t=><option key={t._id} value={t._id} disabled={!t.disponibilite && t._id!==editForm.technicien}>{t.prenom} {t.nom} - {t.disponibilite?`${t.charge??0}% chargé`:'indisponible'}</option>)}</select></div>
              <div className="flex g8 mt4"><button className="btn btn-primary" disabled={workingId===(editOT.mongoId??'') || !editValid} style={{flex:1,justifyContent:'center'}} onClick={handleUpdateOT}>{workingId===(editOT.mongoId??'')?'Enregistrement...':'Enregistrer'}</button><button className="btn btn-secondary" onClick={()=>setEditOT(null)}>Annuler</button></div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  )
}