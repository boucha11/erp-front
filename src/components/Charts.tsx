'use client'
import { useEffect, useState } from 'react'
import { gmaoApi } from '@/lib/api'

interface BD { label:string; value:number; color?:string }

export function BarChart({ data, height=110 }: { data:BD[]; height?:number }) {
  const max = Math.max(...data.map(d=>d.value))
  return (
    <div className="barchart" style={{height}}>
      {data.map((d,i)=>{
        const pct = max>0 ? (d.value/max)*100 : 0
        return(
          <div key={i} className="bcol" style={{height:'100%'}}>
            <span className="bcv">{d.value}</span>
            <div className="bbar" style={{height:`${pct}%`,background:d.color??'var(--primary)',minHeight:4,opacity:.9}} title={`${d.label}: ${d.value}`}/>
            <span className="bcl">{d.label}</span>
          </div>
        )
      })}
    </div>
  )
}

export function DispChart() {
  const [data, setData] = useState<BD[]>([])

  useEffect(() => {
    let mounted = true
    gmaoApi.getDisponibilite7j()
      .then(rows => {
        if (!mounted) return
        setData(rows.map(row => ({
          label: row.label,
          value: row.disponibilite,
          color: row.disponibilite >= 97 ? 'var(--success)' : row.disponibilite < 94 ? 'var(--danger)' : 'var(--primary)',
        })))
      })
      .catch(() => {
        if (mounted) setData([])
      })

    return () => { mounted = false }
  }, [])

  if (data.length === 0) {
    return <div className="tm" style={{fontSize:12}}>Aucune donnée disponible.</div>
  }

  const values = data.map(d => d.value)
  const min = Math.min(...values).toFixed(1)
  const avg = (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1)
  const max = Math.max(...values).toFixed(1)

  return(
    <div>
      <BarChart data={data} height={90}/>
      <div className="flex jb" style={{marginTop:10}}>
        {[{l:'Min 7j',v:`${min}%`,c:'var(--danger)'},{l:'Moy 7j',v:`${avg}%`,c:'var(--primary)'},{l:'Max 7j',v:`${max}%`,c:'var(--success)'}].map(s=>(
          <div key={s.l} style={{textAlign:'center'}}>
            <div className="tm" style={{fontSize:10.5}}>{s.l}</div>
            <div style={{fontWeight:700,fontSize:14,color:s.c}}>{s.v}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

interface DS { label:string; value:number; color:string }
export function DonutChart({ data, size=120 }: { data:DS[]; size?:number }) {
  const total = data.reduce((s,d)=>s+d.value,0)
  const r=(size/2)*.68, cx=size/2, cy=size/2, sw=(size/2)*.28
  let off=0
  const segs = data.map(d=>{
    const pct=d.value/total
    const dash=2*Math.PI*r*pct
    const gap=2*Math.PI*r-dash
    const rot=off*360; off+=pct
    return{...d,dash,gap,rot}
  })
  return(
    <div className="flex ic g16">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{flexShrink:0}}>
        {segs.map((s,i)=>(
          <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={s.color} strokeWidth={sw}
            strokeDasharray={`${s.dash} ${s.gap}`}
            style={{transform:`rotate(${s.rot-90}deg)`,transformOrigin:`${cx}px ${cy}px`}}/>
        ))}
      </svg>
      <div className="flex fc g8">
        {data.map(d=>(
          <div key={d.label} className="flex ic g6">
            <div style={{width:9,height:9,borderRadius:2,background:d.color,flexShrink:0}}/>
            <span style={{fontSize:12.5,flex:1}}>{d.label}</span>
            <span style={{fontSize:13,fontWeight:700}}>{d.value}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}


