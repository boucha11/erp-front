'use client'
import { useEffect, useMemo, useState } from 'react'
import AppLayout from '@/components/AppLayout'
import { type ApiPlanningOT, type ApiPlanningRow, gmaoApi } from '@/lib/api'

const TYPE_STYLE: Record<string,{ label:string; bg:string; text:string }> = {
  corrective:  { label:'Corrective', bg:'#DC2626', text:'#FFF' },
  preventive:  { label:'Préventive', bg:'#2563EB', text:'#FFF' },
  predictive:  { label:'Prédictive', bg:'#0F766E', text:'#FFF' },
  regulatory:  { label:'Réglementaire', bg:'#7C3AED', text:'#FFF' },
}


const STATUS_LABEL: Record<string,string> = {
  open:'Ouvert',
  planned:'Planifié',
  in_progress:'En cours',
  escalated:'Escaladé',
  closed:'Clôturé',
  cancelled:'Annulé',
}

function isoDate(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function fmtHours(minutes = 0) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h > 0 ? `${h}h${m ? ` ${m}min` : ``}` : `${m}min`
}

function formatDay(date: Date) {
  const parts = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' }).formatToParts(date)
  const weekday = parts.find(part => part.type === 'weekday')?.value ?? ''
  const day = parts.find(part => part.type === 'day')?.value ?? ''
  const month = parts.find(part => part.type === 'month')?.value ?? ''
  return { weekday: weekday.replace('.', ''), date: `${day}/${month}` }
}

function weekDays(start?: string) {
  const first = start ? new Date(start) : new Date()
  first.setHours(0, 0, 0, 0)
  return Array.from({ length: 7 }, (_, index) => {
    const d = new Date(first)
    d.setDate(first.getDate() + index)
    return d
  })
}

function dayIndex(dateValue: string, monday: Date) {
  const d = new Date(dateValue)
  d.setHours(0, 0, 0, 0)
  const start = new Date(monday)
  start.setHours(0, 0, 0, 0)
  return Math.round((d.getTime() - start.getTime()) / 86400000)
}

function loadClass(taux: number) {
  if (taux > 100) return { cls:'pf-r', color:'var(--danger)', label:'Surcharge' }
  if (taux > 85) return { cls:'pf-r', color:'var(--danger)', label:'Charge critique' }
  if (taux > 65) return { cls:'pf-a', color:'var(--warning)', label:'Charge élevée' }
  return { cls:'pf-g', color:'var(--success)', label:'Disponible' }
}

function barTitle(ot: ApiPlanningOT) {
  return `${ot.idOT} - ${ot.titre}\n${TYPE_STYLE[ot.typeOT]?.label ?? ot.typeOT} / ${STATUS_LABEL[ot.statut] ?? ot.statut}\n${ot.equipement?.nom ?? 'Équipement'}${ot.equipement?.localisation ? ` - ${ot.equipement.localisation}` : ''}`
}

export default function PlanningPage() {
  const [weekOffset, setWeekOffset] = useState(0)
  const [rows, setRows] = useState<ApiPlanningRow[]>([])
  const [debut, setDebut] = useState('')
  const [fin, setFin] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    setLoading(true)
    setError('')

    gmaoApi.getPlanningSemaine(weekOffset)
      .then(data => {
        if (!mounted) return
        setRows(data.planning)
        setDebut(data.semaine.debut)
        setFin(data.semaine.fin)
      })
      .catch(err => {
        if (mounted) setError(err instanceof Error ? err.message : 'Chargement planning impossible')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [weekOffset])

  const days = weekDays(debut)
  const monday = days[0]
  const today = useMemo(() => isoDate(new Date()), [])
  const dayWidth = 100 / days.length
  const totalOt = rows.reduce((sum, row) => sum + row.ots.length, 0)
  const overloaded = rows.filter(row => row.taux > 100).length
  const surchargeTotal = rows.reduce((sum, row) => sum + (row.surchargeMinutes ?? 0), 0)
  const label = debut && fin
    ? `${new Date(debut).toLocaleDateString('fr-FR')} - ${new Date(fin).toLocaleDateString('fr-FR')}`
    : weekOffset === 0 ? 'Semaine courante' : weekOffset > 0 ? `Semaine +${weekOffset}` : `Semaine ${weekOffset}`

  return (
    <AppLayout>
      <div className="ph flex ic jb">
        <div><h1>Planning interventions</h1><p>Du lundi au dimanche, affectations OT et charge techniciens</p></div>
        <div className="flex g8 ic fw">
          <button className="btn btn-secondary btn-sm" onClick={()=>setWeekOffset(v=>v-1)}>Précédent</button>
          <div style={{padding:'6px 14px',background:'var(--surface)',border:'1px solid var(--border)',borderRadius:8,fontSize:13,fontWeight:600}}>{label}</div>
          <button className="btn btn-secondary btn-sm" onClick={()=>setWeekOffset(v=>v+1)}>Suivant</button>
          {weekOffset!==0&&<button className="btn btn-ghost btn-sm" onClick={()=>setWeekOffset(0)}>Aujourd&apos;hui</button>}
        </div>
      </div>

      {error&&<div className="ab ab-3" style={{marginBottom:14,padding:'10px 14px'}}>{error}</div>}

      <div className="kpi-grid" style={{marginBottom:16}}>
        <div className="kpi kb"><div className="kpi-lbl">OT planifiés</div><div className="kpi-val">{totalOt}</div><div className="kpi-sub">Semaine sélectionnée</div></div>
        <div className="kpi kg"><div className="kpi-lbl">Techniciens</div><div className="kpi-val">{rows.length}</div><div className="kpi-sub">Actifs en base</div></div>
        <div className="kpi ka"><div className="kpi-lbl">Surcharge</div><div className="kpi-val">{overloaded}</div><div className="kpi-sub">{surchargeTotal>0?fmtHours(surchargeTotal):'Aucune surcharge'}</div></div>
      </div>

      <div className="flex g16 ia fw" style={{marginBottom:14}}>
        {Object.entries(TYPE_STYLE).map(([key,item])=>(
          <div key={key} className="flex ic g6"><div style={{width:13,height:13,borderRadius:3,background:item.bg}}/><span style={{fontSize:12.5,color:'var(--t500)'}}>{item.label}</span></div>
        ))}
      </div>

      <div className="card" style={{marginBottom:20,overflow:'hidden'}}>
        <div className="gantt-head">
          {days.map((d,index)=>{
            const f = formatDay(d)
            const isToday = isoDate(d) === today
            const isWeekend = index >= 5
            return (
              <div key={d.toISOString()} className={`gantt-dh${isToday?' today':''}${isWeekend?' weekend':''}`}>
                <span>{f.weekday}</span>
                <strong>{f.date}</strong>
              </div>
            )
          })}
        </div>
        {loading&&<div style={{padding:30,textAlign:'center',color:'var(--t400)'}}>Chargement du planning...</div>}
        {!loading&&rows.map(row=>{
          const tech = row.technicien
          const load = loadClass(row.taux)
          const bars = row.ots
            .map(ot => ({ ot, day: dayIndex(ot.datePlanifiee, monday), style: TYPE_STYLE[ot.typeOT] ?? TYPE_STYLE.corrective }))
            .filter(item => item.day >= 0 && item.day < days.length)

          return (
            <div key={tech._id} className="gantt-row">
              <div className="gantt-lbl">
                <div style={{fontSize:12.5,fontWeight:700,lineHeight:1.3}}>{tech.prenom} {tech.nom}</div>
                <div style={{fontSize:10.5,color:'var(--t400)',marginTop:2}}>{tech.specialite || 'Technicien'}</div>
                <div className="flex ic g5" style={{marginTop:6}}>
                  <div className="prog" style={{width:56}}><div className={`pf ${load.cls}`} style={{width:`${Math.min(row.taux,100)}%`}}/></div>
                  <span style={{fontSize:10.5,fontWeight:700,color:load.color}}>{row.taux}%</span>
                </div>
              </div>
              <div className="gantt-track">
                {days.map((d,di)=><div key={di} className={`gantt-cell${isoDate(d)===today?' today':''}${di>=5?' weekend':''}`}/>) }
                {bars.map(({ot,day,style}, index)=>{
                  const width = Math.max(9, Math.min(dayWidth - 1.5, (Math.max(ot.tempsEstime, 90) / 480) * dayWidth))
                  const top = 8 + (index % 2) * 22
                  return (
                    <div
                      key={ot._id}
                      className="gantt-bar"
                      style={{left:`calc(${day*dayWidth}% + 0.7%)`,width:`calc(${width}%)`,top,background:style.bg,color:style.text}}
                      title={barTitle(ot)}
                    >
                      <span className="gantt-bar-id">{ot.idOT}</span>
                      <span className="gantt-bar-title">{ot.equipement?.nom ?? ot.titre}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
        {!loading&&rows.length===0&&<div style={{padding:30,textAlign:'center',color:'var(--t400)'}}>Aucun technicien actif trouvé.</div>}
      </div>

      <div style={{fontSize:14,fontWeight:700,marginBottom:12}}>Taux de charge des techniciens</div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(210px,1fr))',gap:12}}>
        {rows.map(row=>{
          const t = row.technicien
          const load = loadClass(row.taux)
          const initials = t.initiales || `${t.prenom?.[0] ?? ''}${t.nom?.[0] ?? ''}`.toUpperCase()
          return (
            <div key={t._id} className="card cp">
              <div className="flex ic g10" style={{marginBottom:10}}>
                <div className="avatar" style={{width:36,height:36,background:t.color ?? '#64748B',fontSize:12}}>{initials}</div>
                <div style={{flex:1,minWidth:0}}><div className="fw6 trunc" style={{fontSize:13}}>{t.prenom} {t.nom}</div><div style={{fontSize:11,color:'var(--t400)'}}>{t.specialite || 'Technicien'}</div></div>
                {!t.disponibilite&&<span className="badge badge-danger" style={{fontSize:10}}>Indispo.</span>}
              </div>
              <div className="flex jb tsm" style={{marginBottom:5}}>
                <span className="ts2">Charge</span>
                <span style={{fontWeight:700,color:load.color}}>{row.taux}%</span>
              </div>
              <div className="prog"><div className={`pf ${load.cls}`} style={{width:`${Math.min(row.taux,100)}%`}}/></div>
              <div className="flex jb" style={{marginTop:8,fontSize:11.5,color:'var(--t400)'}}><span>{row.ots.length} OT affecté(s)</span><span>{load.label}</span></div>
              <div style={{marginTop:4,fontSize:11,color:'var(--t400)'}}>{fmtHours(row.tempsTotal ?? 0)} / {fmtHours(row.capacite ?? 0)}</div>
              {(row.surchargeMinutes??0)>0&&<div style={{marginTop:8,fontSize:11.5,color:'var(--warning-t)',background:'var(--warning-l)',padding:'5px 8px',borderRadius:6}}>Surcharge de {fmtHours(row.surchargeMinutes)}</div>}
            </div>
          )
        })}
      </div>
    </AppLayout>
  )
}
