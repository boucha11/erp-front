'use client'
import { useState, useEffect, type ComponentType } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useRole } from '@/components/RoleContext'
import { useAuth } from '@/context/AuthContext'
import type { Role } from '@/data/gmao'
import { authApi, type ApiNotification, gmaoApi } from '@/lib/api'
import {
  Activity,
  ArrowLeft,
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Cpu,
  Gauge,
  LayoutDashboard,
  Package,
  Search as SearchLucide,
  Settings as SettingsLucide,
  ShieldCheck,
  Users,
  Wrench as WrenchLucide,
} from 'lucide-react'

type NavItem = { href:string; label:string; icon:ComponentType<{ size?: number; className?: string }>; badge?:string|number; btype?:'danger'|'info'|'warning'; roles:Role[] }
type SessionUser = { prenom?: string; nom?: string; email?: string; role?: Role }
type NavStats = {
  ot: number
  otCritical: number
  alertes: number
  alertesCritical: number
  stockBas: number
}
const NAV: NavItem[] = [
  { href:'/gmao/dashboard',      label:'Tableau de bord',        icon:LayoutDashboard, roles:['admin','manager'] },
  { href:'/gmao/ordres-travail', label:'Ordres de travail',      icon:ClipboardList, badge:3, btype:'danger', roles:['admin','manager','technician'] },
  { href:'/gmao/mes-ot',         label:'Mes OT du jour',         icon:ClipboardCheck, badge:2, btype:'danger', roles:['admin','technician','manager'] },
  { href:'/gmao/planning',       label:'Planning interventions', icon:CalendarDays, roles:['admin','manager'] },
  { href:'/gmao/equipements',    label:'Referentiel equipements',icon:WrenchLucide, roles:['admin','manager','technician'] },
  { href:'/gmao/iot',            label:'Supervision IoT',        icon:Cpu, badge:2, btype:'info', roles:['admin','manager'] },
  { href:'/gmao/pieces',         label:'Pieces detachees',       icon:Package, badge:'!', btype:'warning', roles:['admin','manager','technician'] },
  { href:'/gmao/techniciens',    label:'Techniciens',            icon:Users, roles:['admin','manager'] },
  { href:'/gmao/gmao-avancee/preventif',    label:'Plans preventifs',       icon:CalendarDays, roles:['admin','manager'] },
  { href:'/gmao/gmao-avancee/analyse',      label:'AMDEC / FMEA',           icon:BarChart3, roles:['admin','manager'] },
  { href:'/gmao/rca',                       label:'RCA / 5 Pourquoi',       icon:Activity, roles:['admin','manager'] },
  { href:'/gmao/weibull',                   label:'Weibull',                icon:Gauge, roles:['admin','manager'] },
  { href:'/gmao/gmao-avancee/conformite',   label:'Conformite',             icon:ShieldCheck, roles:['admin','manager'] },
  { href:'/gmao/kpi',            label:'KPI & Rapports',         icon:BarChart3, roles:['admin','manager'] },
]

const ROLE_HOME: Record<Role,string> = {
  admin: '/gmao/dashboard',
  manager: '/gmao/dashboard',
  technician: '/gmao/mes-ot',
}

const ROLES: Record<Role,{label:string;sub:string;init:string;color:string}> = {
  admin: { label:'Admin', sub:'Administration', init:'AD', color:'#1b2a6b' },
  manager: { label:'Responsable', sub:'Maintenance', init:'RM', color:'#c8202f' },
  technician: { label:'Technicien', sub:'Session technicien', init:'TC', color:'#1b2a6b' },
}

const ERP_HOME: Record<string,string> = {
  ADMIN: '/dashboard/admin',
  HR_MANAGER: '/dashboard/hr',
  MARKETING_MANAGER: '/dashboard/marketing',
  SALES_MANAGER: '/dashboard/sales',
  STOCK_MANAGER: '/dashboard/stock',
  DEPOT_MANAGER: '/dashboard/depot',
  COMMERCIAL_MANAGER: '/dashboard/commercial',
  FINANCE_MANAGER: '/dashboard/finance',
  PURCHASE_MANAGER: '/dashboard/achat',
  EMPLOYEE: '/dashboard/employee',
  PRODUCTION_MANAGER: '/dashboard/production',
  MAINTENANCE_MANAGER: '/dashboard/gmao',
}

const PAGE_TITLE: Record<string,string> = {
  '/gmao/dashboard':'Tableau de bord Gestion maintenance', '/gmao/ordres-travail':'Ordres de travail',
  '/gmao/mes-ot':'Mes OT du jour', '/gmao/planning':'Planning interventions',
  '/gmao/equipements':'Référentiel equipements', '/gmao/iot':'Supervision IoT simulée',
  '/gmao/pieces':'Pieces détachées', '/gmao/techniciens':'Techniciens',
  '/gmao/gmao-avancee':'Gestion maintenance avancee',
  '/gmao/gmao-avancee/preventif':'Plans preventifs',
  '/gmao/gmao-avancee/analyse':'AMDEC / FMEA',
  '/gmao/rca':'RCA / 5 Pourquoi',
  '/gmao/weibull':'Weibull',
  '/gmao/gmao-avancee/conformite':'Conformite',
  '/gmao/kpi':'KPI & Rapports',
}
function SearchIcon(){ return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg> }
function WrenchIcon(){ return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg> }
function SettingsIcon(){ return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15.5A3.5 3.5 0 1 0 12 8a3.5 3.5 0 0 0 0 7.5Z"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.56 1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.56-1 1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.56V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.56 1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.2.6.77 1 1.4 1H21a2 2 0 1 1 0 4h-.09c-.63 0-1.2.4-1.51 1Z"/></svg> }

function Sidebar() {
  const { role } = useRole()
  const { user: erpUser } = useAuth()
  const path = usePathname()
  const [stats, setStats] = useState<NavStats>({ ot: 0, otCritical: 0, alertes: 0, alertesCritical: 0, stockBas: 0 })
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null)
  const [currentHash, setCurrentHash] = useState('')
  const rc = ROLES[role]
  const visible = NAV.filter(n => n.roles.includes(role))
  const erpHome = erpUser ? ERP_HOME[erpUser.role] ?? '/dashboard' : '/dashboard'

  useEffect(() => {
    let mounted = true
    Promise.allSettled([gmaoApi.getOrdresTravail(), gmaoApi.getAlertes(), gmaoApi.getDashboardKpi()])
      .then(([otsResult, alertesResult, kpiResult]) => {
        if (!mounted) return
        const ots = otsResult.status === 'fulfilled' ? otsResult.value : []
        const alertes = alertesResult.status === 'fulfilled' ? alertesResult.value : []
        const stockBas = kpiResult.status === 'fulfilled' ? kpiResult.value.stocks.piecesStockBas : 0
        const openOT = ots.filter(ot => ot.statut !== 'closed')
        const activeAlertes = alertes.filter(a => a.statut === 'active')
        setStats({
          ot: openOT.length,
          otCritical: openOT.filter(ot => ot.priorite === 'critical').length,
          alertes: activeAlertes.length,
          alertesCritical: activeAlertes.filter(a => a.niveau === 3).length,
          stockBas,
        })
      })
    return () => { mounted = false }
  }, [path])

  useEffect(() => {
    const raw = window.localStorage.getItem('gmao-user')
    setSessionUser(raw ? JSON.parse(raw) as SessionUser : null)
  }, [path])

  useEffect(() => {
    const updateHash = () => setCurrentHash(window.location.hash)
    updateHash()
    window.addEventListener('hashchange', updateHash)
    return () => window.removeEventListener('hashchange', updateHash)
  }, [path])

  function navBadge(item: NavItem) {
    if (item.href === '/gmao/ordres-travail') {
      if (!stats.ot) return null
      return { value: stats.otCritical ? stats.otCritical : stats.ot, type: stats.otCritical ? 'danger' : 'warning' as const }
    }
    if (item.href === '/gmao/mes-ot') {
      if (!stats.ot) return null
      return { value: stats.otCritical ? stats.otCritical : stats.ot, type: stats.otCritical ? 'danger' : 'info' as const }
    }
    if (item.href === '/gmao/iot') {
      if (!stats.alertes) return null
      return { value: stats.alertesCritical ? stats.alertesCritical : stats.alertes, type: stats.alertesCritical ? 'danger' : 'warning' as const }
    }
    if (item.href === '/gmao/pieces') {
      if (!stats.stockBas) return null
      return { value: stats.stockBas, type: 'warning' as const }
    }
    return item.badge !== undefined ? { value: item.badge, type: item.btype ?? 'danger' as const } : null
  }

  function isActive(href: string) {
    const cleanHref = href.split('#')[0]
    const hash = href.includes('#') ? `#${href.split('#')[1]}` : ''
    if (hash) return path === cleanHref && currentHash === hash
    return path === cleanHref
  }

  return (
    <aside className="sidebar">
      <div className="logo">
        <div className="logo-icon"><WrenchLucide size={16} /></div>
        <div><div className="logo-name">Gestion maintenance</div><div className="logo-ver">ERP Industriel v3.0</div></div>
      </div>

      <nav className="nav-g">
        <div className="nav-gl">Navigation</div>
        {visible.map(n => (
          (() => {
            const badge = navBadge(n)
            const Icon = n.icon
            return (
              <Link key={n.href} href={n.href} className={`nav-a${isActive(n.href) ? ' active' : ''}`}>
                <Icon size={16} className="nav-ico" />
                <span style={{flex:1}}>{n.label}</span>
                {badge && <span className={`nav-pill np-${badge.type}`}>{badge.value}</span>}
              </Link>
            )
          })()
        ))}
      </nav>

            <div className="role-footer">
        <Link className="nav-a gmao-erp-return" href={erpHome}>
          <ArrowLeft size={15} className="nav-ico" />
          <span>Retour ERP</span>
        </Link>
        <div className="role-card" style={{cursor:'default'}}>
          <div className="avatar" style={{width:28,height:28,background:rc.color,fontSize:10}}>{rc.init}</div>
          <div style={{flex:1,minWidth:0}}>
            <div className="trunc" style={{fontSize:12,fontWeight:600,color:'var(--t900)'}}>
              {sessionUser ? `${sessionUser.prenom ?? ''} ${sessionUser.nom ?? ''}`.trim() || rc.label : rc.label}
            </div>
            <div className="trunc" style={{fontSize:10.5,color:'var(--t400)'}}>
              {sessionUser?.email ?? rc.sub}
            </div>
          </div>
        </div>
      </div>
    </aside>
  )
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const router = useRouter()
  const { role, setRole } = useRole()
  const { user: erpUser, logout: logoutErp } = useAuth()
  const [key, setKey] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [user, setUser] = useState<SessionUser | null>(null)
  const [notifications, setNotifications] = useState<ApiNotification[]>([])
  const [deletingNotificationId, setDeletingNotificationId] = useState<string | null>(null)
  const unreadNotifications = notifications.filter(n => !n.lu).length
  const erpHome = erpUser ? ERP_HOME[erpUser.role] ?? '/dashboard' : '/dashboard'
  useEffect(() => { setKey(k => k + 1) }, [path])
  useEffect(() => {
    let mounted = true
    authApi.me()
      .then(session => {
        if (!mounted) return
        setRole(session.user.role)
        setUser(session.user)
      })
      .catch(() => {
        if (mounted) router.push('/login')
      })
    return () => { mounted = false }
  }, [router, setRole])
  useEffect(() => {
    let mounted = true
    gmaoApi.getNotifications()
      .then(data => {
        if (mounted) setNotifications(data.notifications)
      })
      .catch(() => {
        if (mounted) setNotifications([])
      })
    return () => { mounted = false }
  }, [role, path])
  const today = new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})

  function handleLogout() {
    authApi.logout()
    logoutErp()
    window.localStorage.removeItem('gmao-role')
    setUser(null)
    setSettingsOpen(false)
    router.push('/login')
  }

  function handleLogin() {
    setSettingsOpen(false)
    router.push('/login')
  }

  async function handleReadNotification(id: string) {
    try {
      const updated = await gmaoApi.markNotificationRead(id)
      setNotifications(items => items.map(item => item._id === id ? updated : item))
    } catch {}
  }
  async function handleDeleteNotification(id: string) {
    if (deletingNotificationId === id) return

    const previousNotifications = notifications
    setDeletingNotificationId(id)
    setNotifications(items => items.filter(item => item._id !== id))

    try {
      await gmaoApi.deleteNotification(id)
      const data = await gmaoApi.getNotifications()
      setNotifications(data.notifications)
    } catch (err) {
      setNotifications(previousNotifications)
      window.alert(err instanceof Error ? err.message : 'Suppression impossible')
    } finally {
      setDeletingNotificationId(null)
    }
  }

  return (
    <div className="shell">
      <Sidebar />
      <div className="main">
        <header className="topbar">
          <div>
            <div style={{fontSize:13.5,fontWeight:600,color:'var(--t900)'}}>{PAGE_TITLE[path] ?? 'Gestion maintenance'}</div>
            <div style={{fontSize:11,color:'var(--t400)',textTransform:'capitalize'}}>{today}</div>
          </div>
                    <div className="mla flex ic g10">
            <Link className="btn btn-secondary btn-sm gmao-top-return" href={erpHome}><ArrowLeft size={14} />Retour ERP</Link>
            <div className="ts"><span className="dot dot-ok" />Système opérationnel</div>
            <div className="srch"><SearchLucide size={13} />Rechercher...</div>
            <div style={{position:'relative'}}>
              <button
                className="btn btn-secondary btn-icon btn-sm"
                aria-label="Paramètres"
                title="Paramètres"
                onClick={()=>setSettingsOpen(v=>!v)}
                style={{position:'relative'}}
              >
                <SettingsLucide size={16} />
                {unreadNotifications>0&&(
                  <span style={{position:'absolute',top:-7,right:-7,minWidth:17,height:17,padding:'0 5px',borderRadius:99,background:'var(--danger)',color:'#fff',fontSize:10,fontWeight:800,display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 0 0 2px var(--surface)'}}>
                    {unreadNotifications}
                  </span>
                )}
              </button>
              {settingsOpen&&(
                <div className="card" style={{position:'absolute',right:0,top:34,width:340,zIndex:50,padding:10,boxShadow:'var(--sh-lg)'}}>
                  <div style={{padding:'6px 8px 10px',borderBottom:'1px solid var(--border)',marginBottom:8}}>
                    <div style={{fontSize:12,fontWeight:700,color:'var(--t900)'}}>
                      {user ? `${user.prenom ?? ''} ${user.nom ?? ''}`.trim() || user.email : 'Session non connectée'}
                    </div>
                    <div style={{fontSize:11,color:'var(--t400)',marginTop:2}}>{user?.email ?? 'Veuillez vous connecter'}</div>
                    <div className="chip" style={{marginTop:8}}>{ROLES[role].label}</div>
                  </div>
                  <div className="flex fc g4">
                    <Link className="nav-a" href={ROLE_HOME[role]} onClick={()=>setSettingsOpen(false)}>Accueil session</Link>
                    {(role==='admin'||role==='manager')&&<Link className="nav-a" href="/gmao/techniciens" onClick={()=>setSettingsOpen(false)}>Gestion techniciens</Link>}
                    <Link className="nav-a" href="/gmao/kpi" onClick={()=>setSettingsOpen(false)}>Rapports</Link>
                    {notifications.length>0&&(
                      <div style={{borderTop:'1px solid var(--border)',marginTop:6,paddingTop:8}}>
                        <div style={{fontSize:11,fontWeight:700,color:'var(--t400)',textTransform:'uppercase',margin:'0 6px 6px'}}>
                          Notifications
                        </div>
                        <div className="flex fc g6" style={{maxHeight:250,overflowY:'auto'}}>
                          {notifications.slice(0,5).map(n=>(
                            <div key={n._id} style={{border:'1px solid var(--border)',borderRadius:8,padding:'8px 9px',background:n.lu?'var(--surface)':'#EFF6FF'}}>
                              <div className="flex ic g6" style={{marginBottom:4}}>
                                <span className={`nav-pill ${n.lu?'np-info':'np-danger'}`}>{n.lu?'Lu':'New'}</span>
                                <div style={{fontSize:12,fontWeight:700,color:'var(--t900)'}}>{n.titre}</div>
                              </div>
                              <div style={{fontSize:11.5,color:'var(--t500)',lineHeight:1.45}}>{n.message}</div>
                              {n.donnees&&(
                                <div className="mono" style={{fontSize:11,marginTop:6,color:'var(--t700)',lineHeight:1.5}}>
                                  {n.donnees.role && <>Type: {n.donnees.role}<br/></>}
                                  {n.donnees.email && <>Email: {n.donnees.email}<br/></>}
                                  {n.donnees.password && <>MDP: {n.donnees.password}<br/></>}
                                  {n.donnees.adresse && <>Adresse: {n.donnees.adresse}<br/></>}
                                  {n.donnees.nomPiece && <>Piece: {n.donnees.nomPiece}<br/></>}
                                  {n.donnees.reference && <>Reference: {n.donnees.reference}<br/></>}
                                  {n.donnees.quantiteRetiree !== undefined && <>Quantite retiree: {n.donnees.quantiteRetiree} {n.donnees.unite || ''}<br/></>}
                                  {n.donnees.ancienStock !== undefined && <>Ancien stock: {n.donnees.ancienStock}<br/></>}
                                  {n.donnees.nouveauStock !== undefined && <>Nouveau stock: {n.donnees.nouveauStock}</>}
                                </div>
                              )}
                              <div className="flex ic g6" style={{marginTop:7}}>
                                {!n.lu&&<button type="button" className="btn btn-secondary btn-xs" onClick={(event)=>{event.preventDefault(); event.stopPropagation(); handleReadNotification(n._id)}}>Marquer lu</button>}
                                <button type="button" className="btn btn-secondary btn-xs" disabled={deletingNotificationId===n._id} style={{color:'var(--danger)',opacity:deletingNotificationId===n._id?0.65:1}} onClick={(event)=>{event.preventDefault(); event.stopPropagation(); handleDeleteNotification(n._id)}}>{deletingNotificationId===n._id?'Suppression...':'Supprimer'}</button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {user ? (
                      <button className="nav-a" style={{width:'100%',border:0,background:'transparent',fontFamily:'var(--font)',textAlign:'left',color:'var(--danger)'}} onClick={handleLogout}>Déconnexion</button>
                    ) : (
                      <button className="nav-a" style={{width:'100%',border:0,background:'transparent',fontFamily:'var(--font)',textAlign:'left'}} onClick={handleLogin}>Connexion</button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="content">
          <div key={key} className="pg">{children}</div>
        </main>
      </div>
    </div>
  )
}











