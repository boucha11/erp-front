'use client'
import { useMemo, useState, useEffect } from 'react'
import Link from 'next/link'
import AppLayout from '@/components/AppLayout'
import { fmtTime } from '@/data/gmao'
import { type ApiOrdreTravail, type ApiPieceDetachee, gmaoApi } from '@/lib/api'

const STEPS = [
  'Consulter les consignes de sécurité EPI',
  'Vérifier la disponibilité des pièces nécessaires',
  'Consigner l\'équipement (procédure LOTO)',
  'Effectuer le diagnostic sur site',
  'Réaliser les travaux de maintenance',
  'Tester le fonctionnement post-intervention',
  'Nettoyer le poste de travail',
  'Saisir le compte-rendu d\'intervention',
]

function Timer({ startedAt }: { startedAt?: string }) {
  const initialSeconds = startedAt ? Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000)) : 0
  const [s, setS] = useState(initialSeconds)
  useEffect(() => { const id = setInterval(() => setS(v => v + 1), 1000); return () => clearInterval(id) }, [])
  const h = Math.floor(s/3600), m = Math.floor((s%3600)/60), sec = s%60
  return <span className="mono" style={{fontSize:28,fontWeight:700,color:'var(--primary)',letterSpacing:2}}>{String(h).padStart(2,'0')}:{String(m).padStart(2,'0')}:{String(sec).padStart(2,'0')}</span>
}

function XIcon(){ return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg> }

export default function MesOTPage() {
  const [active, setActive]   = useState<string|null>(null)
  const [running, setRunning] = useState<Record<string,boolean>>({})
  const [checks, setChecks]   = useState<Record<string,Set<number>>>({})
  const [cloture, setCloture] = useState<string|null>(null)
  const [myOTs, setMyOTs] = useState<ApiOrdreTravail[]>([])
  const [pieces, setPieces] = useState<ApiPieceDetachee[]>([])
  const [workingId, setWorkingId] = useState('')
  const [error, setError] = useState('')
  const today = useMemo(() => new Date().toISOString().slice(0, 10), [])
  const todayLabel = useMemo(() => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(new Date()), [])

  useEffect(() => {
    let mounted = true

    Promise.all([gmaoApi.getOrdresTravail(), gmaoApi.getPieces()])
      .then(([ots, apiPieces]) => {
        const visible = ots.filter(ot => ot.statut !== 'closed' && ot.datePlanifiee === today)
        if (mounted) {
          setMyOTs(visible)
          setPieces(apiPieces)
        }
      })
      .catch(err => {
        if (mounted) setError(err instanceof Error ? err.message : 'Chargement impossible')
      })

    return () => {
      mounted = false
    }
  }, [today])

  const toggle = (id: string, i: number) => setChecks(prev => {
    const s = new Set(prev[id] ?? [])
    s.has(i) ? s.delete(i) : s.add(i)
    return { ...prev, [id]: s }
  })

  function replaceOT(updated: ApiOrdreTravail) {
    setMyOTs(items => items.map(item => item.mongoId === updated.mongoId || item.idOT === updated.idOT ? updated : item).filter(item => item.statut !== 'closed'))
    if (updated.statut === 'closed') setActive(null)
  }

  async function handleDemarrer(ot: ApiOrdreTravail) {
    if (!ot.mongoId) return setError('Identifiant de donnÃ©es manquant pour cet OT.')
    setWorkingId(ot.mongoId)
    setError('')
    try {
      const updated = await gmaoApi.demarrerOrdreTravail(ot.mongoId)
      replaceOT(updated)
      setRunning(r=>({...r,[ot.idOT]:true}))
      setActive(ot.idOT)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'DÃ©marrage impossible')
    } finally {
      setWorkingId('')
    }
  }

  async function handleEscalader(ot: ApiOrdreTravail) {
    if (!ot.mongoId) return setError('Identifiant de donnÃ©es manquant pour cet OT.')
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

  async function handleCloturer(idOT: string) {
    const ot = myOTs.find(item => item.idOT === idOT)
    if (!ot?.mongoId) return setError('Identifiant de donnÃ©es manquant pour cet OT.')
    setWorkingId(ot.mongoId)
    setError('')
    try {
      replaceOT(await gmaoApi.cloturerOrdreTravail(ot.mongoId, {
        resultat: 'resolved',
        travailRealise: 'Intervention terminÃ©e depuis Mes OT.',
        tempsReel: ot.tempsEstime,
      }))
      setCloture(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ClÃ´ture impossible')
    } finally {
      setWorkingId('')
    }
  }

  return (
    <AppLayout>
      <div className="ph flex ic jb">
        <div>
          <h1>Mes OT du jour</h1>
          <p>Interventions assignées - {todayLabel}</p>
        </div>
        <Link href="/gmao/ordres-travail?openCreate=1&urgent=1" className="btn btn-danger">Maintenance urgente</Link>
      </div>
      {error&&<div className="ab ab-3" style={{marginBottom:14,padding:'10px 14px'}}>{error}</div>}
      <div className="flex g16 ia">
        <div className="flex fc g12" style={{flex:1}}>
          {myOTs.map(ot => {
            const isRun = running[ot.idOT]
            const n = checks[ot.idOT]?.size ?? 0
            const pct = isRun ? Math.min(100, Math.round((n/STEPS.length)*100)) : 0
            return (
              <div key={ot.idOT} className={`ot-card ot-${ot.priorite}`} style={{border:active===ot.idOT?'2px solid var(--primary)':''}} onClick={()=>setActive(id=>id===ot.idOT?null:ot.idOT)}>
                <div className="flex ia jb g10">
                  <div style={{flex:1}}>
                    <div className="flex ic g8" style={{marginBottom:5}}>
                      <span className="mono tm" style={{fontSize:11}}>{ot.idOT}</span>
                      <span className={`badge badge-${ot.priorite}`}>{ot.priorite==='critical'?'Critique':ot.priorite==='high'?'Élevée':'Normale'}</span>
                      {isRun&&<span className="badge badge-warning">En cours</span>}
                    </div>
                    <div style={{fontWeight:700,fontSize:15,marginBottom:3}}>{ot.equipementNom}</div>
                    <div style={{fontSize:12.5,color:'var(--t500)',lineHeight:1.5}}>{ot.description}</div>
                  </div>
                  <div style={{textAlign:'right',flexShrink:0}}>
                    <div style={{fontSize:10.5,color:'var(--t400)'}}>Estimé</div>
                    <div style={{fontWeight:700,fontSize:16}}>{fmtTime(ot.tempsEstime)}</div>
                  </div>
                </div>
                {isRun&&(
                  <div style={{marginTop:12}}>
                    <Timer startedAt={ot.dateCreation}/>
                    <div style={{marginTop:8}}>
                      <div className="flex jb tsm tm" style={{marginBottom:4}}><span>{n}/{STEPS.length} étapes</span><span>{pct}%</span></div>
                      <div className="prog"><div className={`pf ${pct>80?'pf-g':pct>50?'pf-b':'pf-a'}`} style={{width:`${pct}%`}}/></div>
                    </div>
                  </div>
                )}
                <div className="flex g8" style={{marginTop:12}}>
                  {!isRun
                    ? <button className="btn btn-primary btn-primary-sm" disabled={workingId===(ot.mongoId??'')} onClick={e=>{e.stopPropagation();handleDemarrer(ot)}}>{workingId===(ot.mongoId??'')?'Action...':'Démarrer'}</button>
                    : <><button className="btn btn-danger btn-sm" onClick={e=>{e.stopPropagation();setCloture(ot.idOT)}}>Clôturer</button>
                       <button className="btn btn-secondary btn-sm" style={{color:'var(--warning)'}} onClick={e=>{e.stopPropagation();handleEscalader(ot)}}>Escalader</button></>
                  }
                  <button className="btn btn-ghost btn-sm" onClick={e=>{e.stopPropagation();setActive(ot.idOT)}}>Fiche</button>
                </div>
              </div>
            )
          })}
          {myOTs.length===0&&<div className="card" style={{padding:30,textAlign:'center',color:'var(--t400)'}}>Aucun OT assigné pour aujourd&apos;hui.</div>}
        </div>

        {active && (
          <div style={{width:360,flexShrink:0,display:'flex',flexDirection:'column',gap:14}}>
            <div className="card">
              <div className="ch"><span className="ct">Checklist intervention</span><span className="badge badge-info">{checks[active]?.size??0}/{STEPS.length}</span></div>
              <div className="cp flex fc g4">
                {STEPS.map((step,i)=>{
                  const done = checks[active]?.has(i)??false
                  return(
                    <div key={i} className={`chk${done?' done':''}`} onClick={()=>toggle(active,i)}>
                      <div className={`chk-box${done?' ck':''}`}>
                        {done&&<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
                      </div>
                      <span style={{fontSize:12.5,color:done?'var(--success-t)':'var(--t500)',textDecoration:done?'line-through':'none'}}>{step}</span>
                    </div>
                  )
                })}
              </div>
            </div>
            <div className="card">
              <div className="ch"><span className="ct">Pièces détachées</span><span className="chip">PDR</span></div>
              <div className="cp flex fc g10">
                {pieces.slice(0,4).map(p=>(
                  <div key={p.idPiece} className="flex ic g10">
                    <div style={{flex:1}}>
                      <div className="fw6" style={{fontSize:13}}>{p.nomPiece}</div>
                      <div className="mono tm" style={{fontSize:10.5}}>{p.reference}</div>
                    </div>
                    <div style={{textAlign:'right'}}>
                      <div style={{fontWeight:700,fontSize:13,color:p.quantiteStock<=p.seuilAlerte?'var(--danger)':'var(--success)'}}>{p.quantiteStock} {p.unite}</div>
                      {p.quantiteStock<=p.seuilAlerte&&<div style={{fontSize:10,color:'var(--danger)'}}>Stock bas</div>}
                    </div>
                    <button className="btn btn-secondary btn-xs" onClick={async()=>{
                      if(!p.mongoId) return setError('Identifiant de donnÃ©es manquant pour cette piÃ¨ce.')
                      const raw = window.prompt(`Quantité à consommer pour ${p.nomPiece}`, '1')
                      const quantite = Number(raw)
                      if(!raw || !Number.isFinite(quantite) || quantite <= 0) return
                      if(quantite > p.quantiteStock) return setError(`Stock insuffisant : ${p.quantiteStock} ${p.unite} disponible.`)
                      try {
                        const updated = await gmaoApi.consommerPiece(p.mongoId, quantite)
                        setPieces(items=>items.map(item=>item.mongoId===updated.mongoId||item.idPiece===updated.idPiece?updated:item))
                      } catch(err) {
                        setError(err instanceof Error ? err.message : 'Consommation impossible')
                      }
                    }}>Consommer</button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {cloture&&(
        <div className="modal-bg" onClick={e=>{if(e.target===e.currentTarget)setCloture(null)}}>
          <div className="modal">
            <div className="modal-h"><div><div style={{fontSize:11,color:'var(--t400)',fontWeight:600}}>CLÔTURE OT</div><div style={{fontSize:15,fontWeight:700,marginTop:2}}>{cloture}</div></div><button className="cls" onClick={()=>setCloture(null)}><XIcon/></button></div>
            <div className="modal-b flex fc g14">
              <div className="ir"><label className="irl" style={{marginBottom:4}}>Résultat *</label><select className="input"><option>Problème résolu</option><option>Résolution partielle</option><option>Non résolu – escalade</option></select></div>
              <div className="ir"><label className="irl" style={{marginBottom:4}}>Cause racine</label><input className="input" placeholder="Ex: Roulement HS, joint défectueux…"/></div>
              <div className="ir"><label className="irl" style={{marginBottom:4}}>Description des travaux *</label><textarea className="input" rows={3} placeholder="Décrire précisément les actions effectuées…"/></div>
              <div className="ir"><label className="irl" style={{marginBottom:4}}>Recommandations</label><textarea className="input" rows={2} placeholder="Actions préventives recommandées…"/></div>
              <div className="flex g8"><button className="btn btn-primary" disabled={!!workingId} style={{flex:1,justifyContent:'center'} } onClick={()=>handleCloturer(cloture)}>Valider la clôture</button><button className="btn btn-secondary" onClick={()=>setCloture(null)}>Annuler</button></div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  )
}
