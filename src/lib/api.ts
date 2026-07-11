import type {
  Equipement,
  AlerteIA,
  OrdreTravail,
  OTStatus,
  OTType,
  PieceDetachee,
  Priority,
  Role,
} from '@/data/gmao'

const API_URL = process.env.NEXT_PUBLIC_GMAO_API_URL ?? `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api'}/gmao`
const TOKEN_KEY = 'gmao_token'

type ApiEnvelope<T> = {
  success: boolean
  message?: string
  data: T
}

type PaginatedEnvelope<T> = ApiEnvelope<T[]> & {
  pagination?: {
    total: number
    page: number
    limit: number
    totalPages: number
    hasNext: boolean
    hasPrev: boolean
  }
}

type MongoRef = {
  _id?: string
  id?: string
  idEquipement?: string
  nom?: string
  prenom?: string
  localisation?: string
}

type MongoEquipement = Equipement & {
  _id?: string
  id?: string
}

export type ApiEquipement = Equipement & {
  mongoId?: string
}

export type ApiOrdreTravail = OrdreTravail & {
  mongoId?: string
}

export type ApiPieceHistorique = {
  date: string
  type: 'consommation' | 'commande'
  quantite: number
  observation?: string
  technicienNom?: string
}

export type ApiPieceDetachee = PieceDetachee & {
  mongoId?: string
  historique?: ApiPieceHistorique[]
}

export type ApiAlerteIA = AlerteIA & {
  mongoId?: string
}

export type ApiUser = {
  _id: string
  nom: string
  prenom: string
  email: string
  role: Role
  specialite?: string
  telephone?: string
  adresse?: string
  cin?: string
  departement?: string
  habilitations?: string[]
  certifications?: string[]
  planningIntervention?: string
  astreintes?: string
  initiales?: string
  color?: string
  charge?: number
  disponibilite?: boolean
}

export type CreateTechnicienPayload = {
  nom: string
  prenom: string
  email: string
  password: string
  specialite: string
  telephone?: string
  adresse?: string
  cin?: string
  departement?: string
  habilitations?: string[]
  certifications?: string[]
  planningIntervention?: string
  astreintes?: string
}

export type CreateResponsablePayload = {
  nom: string
  prenom: string
  email: string
  password?: string
  telephone?: string
  adresse?: string
  cin?: string
  departement?: string
  habilitations?: string[]
  certifications?: string[]
  planningIntervention?: string
  astreintes?: string
}

export type CreateOrdreTravailPayload = {
  titre: string
  description: string
  equipement: string
  technicien?: string
  typeOT: OTType
  priorite: Priority
  datePlanifiee: string
  tempsEstime: number
}

export type UpdateOrdreTravailPayload = Partial<CreateOrdreTravailPayload>

export type ApiPlanningOT = {
  _id: string
  idOT: string
  titre: string
  typeOT: OTType
  priorite: Priority
  statut: OTStatus | 'escalated' | 'cancelled'
  datePlanifiee: string
  tempsEstime: number
  equipement?: {
    nom?: string
    localisation?: string
  }
}

export type ApiPlanningRow = {
  technicien: ApiUser
  taux: number
  tempsTotal?: number
  capacite?: number
  surchargeMinutes?: number
  ots: ApiPlanningOT[]
}

export type ApiDashboardKpi = {
  equipements: { total: number; operationnels: number; enPanne: number; enMaintenance: number }
  ordresTravail: { ouverts: number; enCours: number; planifies: number; clos24h: number }
  maintenance: { mttrMoyen: number; dispMoyenne: number; complianceMoyenne: number; coutMois: number }
  iot: { capteursActifs: number; alertesActives: number }
  stocks: { piecesStockBas: number; totalPieces: number }
}

export type ApiParetoPanne = {
  rang: number
  equipementId?: string
  equipement: string
  idEquipement?: string
  count: number
  tempsArretHeures: number
  pourcentage: number
  cumul: number
}

export type ApiCapteurIoT = {
  _id?: string
  id?: string
  idCapteur: string
  typeCapteur: string
  unite: string
  protocole?: string
  equipement?: MongoRef | string
  valeur: number
  seuilAlerte: number
  seuilCritique: number
  niveau: 'ok' | 'warn' | 'crit'
  derniereMaj?: string
  actif?: boolean
  position?: string
}

export type ApiNotification = {
  _id: string
  type: string
  titre: string
  message: string
  cibleRole: Role
  lu: boolean
  createdAt: string
  donnees?: {
    role?: string
    email?: string
    password?: string
    adresse?: string
    telephone?: string
    cin?: string
    departement?: string
    specialite?: string
    nomPiece?: string
    reference?: string
    quantiteRetiree?: number
    ancienStock?: number
    nouveauStock?: number
    unite?: string
  }
  creePar?: {
    nom?: string
    prenom?: string
    email?: string
    role?: Role
  }
}

export type ApiPlanPreventif = {
  _id: string
  nom?: string
  idPlan?: string
  description?: string
  dateProchaine?: string
  derniereMaintenance?: string
  frequenceJours?: number
  frequenceLabel?: string
  dureeEstimeeMin?: number
  compliancePct?: number
  operations?: Array<{ ordre?: number; description?: string; dureeMin?: number; competence?: string }>
  piecesRequises?: Array<{ piece?: MongoRef | string; quantite?: number }>
  equipement?: MongoRef
}

export type ApiGmaoAvancee = {
  analyses: Array<{ _id: string; titre: string; equipementNom?: string; composant?: string; fonction?: string; modeDefaillance?: string; effet?: string; cause?: string; gravite?: number; occurrence?: number; detection?: number; rpn?: number; niveauRisque?: string; actionRecommandee?: string; responsable?: string; statutFmea?: string; dateAnalyse?: string; dateEcheance?: string; commentaire?: string; causeRacine?: string; methode: string; criticite: string; frequence: number; impactHeures: number; actions?: string; statut: string; equipement?: MongoRef }>
  conformites: Array<{ _id: string; typeControle: string; organisme?: string; dateDerniere?: string; dateEcheance: string; periodiciteMois?: number; statut: string; document?: string; observations?: string; equipement?: MongoRef }>
  plansPreventifs: ApiPlanPreventif[]
  stats: { analysesOuvertes: number; conformitesExpirees: number; conformitesProches: number }
}

export type ApiRcaStatus = 'Ouvert' | 'En cours' | 'Cloture'

export type ApiRca = {
  _id: string
  reference: string
  titre: string
  equipement?: MongoRef | string
  descriptionProbleme: string
  pourquoi1?: string
  reponse1?: string
  pourquoi2?: string
  reponse2?: string
  pourquoi3?: string
  reponse3?: string
  pourquoi4?: string
  reponse4?: string
  pourquoi5?: string
  reponse5?: string
  causeRacine: string
  actionCorrective?: string
  actionPreventive?: string
  responsable: string
  dateEcheance?: string
  statut: ApiRcaStatus
  createdAt?: string
  updatedAt?: string
}

export type RcaPayload = {
  titre: string
  equipement: string
  descriptionProbleme: string
  pourquoi1: string
  reponse1: string
  pourquoi2: string
  reponse2: string
  pourquoi3: string
  reponse3: string
  pourquoi4: string
  reponse4: string
  pourquoi5: string
  reponse5: string
  causeRacine: string
  actionCorrective: string
  actionPreventive: string
  responsable: string
  dateEcheance: string
  statut: ApiRcaStatus
}

export type ApiWeibull = {
  _id: string
  equipement?: MongoRef | string
  dureesVie: number[]
  beta: number
  eta: number
  mtbf: number
  tauxDefaillance: number
  probabilitePanne: number
  fiabiliteRestante: number
  ageActuel: number
  recommandation: string
  createdAt?: string
  updatedAt?: string
}

export type WeibullPayload = {
  equipement: string
  dureesVie: number[]
  beta?: number | ''
  eta?: number | ''
  ageActuel: number
}

export type CreateEquipementPayload = {
  idEquipement: string
  nom: string
  type: string
  localisation: string
  site?: string
  batiment?: string
  ligne?: string
  etat: Equipement['etat']
  dateInstallation: string
  dateMiseEnService?: string
  fournisseur?: string
  marque?: string
  modele?: string
  numeroSerie?: string
  coutAcquisition?: number
  valeurNette?: number
  planPreventif?: Equipement['planPreventif']
  qrCode?: string
  rfidTag?: string
  documents?: Equipement['documents']
}

export type CreatePiecePayload = {
  nomPiece: string
  reference: string
  description?: string
  categorie: PieceDetachee['categorie']
  fournisseur?: string
  quantiteStock: number
  seuilAlerte: number
  seuilCritique: number
  stockMaximum?: number
  emplacement?: string
  prixUnitaire: number
  unite: string
}

type MongoPiece = Omit<PieceDetachee, 'equipementsCompatibles'> & {
  _id?: string
  id?: string
  equipementsCompatibles?: Array<MongoRef | string>
  historique?: Array<{
    date?: string
    type?: 'consommation' | 'commande'
    quantite?: number
    observation?: string
    technicien?: MongoRef | string
  }>
}

type MongoOrdreTravail = {
  _id?: string
  id?: string
  idOT?: string
  typeOT: OTType
  statut: OTStatus | 'cancelled'
  priorite: Priority
  equipement?: MongoRef | string
  technicien?: MongoRef | string
  description: string
  datePlanifiee: string
  createdAt?: string
  tempsEstime: number
  tempsReel?: number
  dateCloture?: string
  cloture?: {
    causePanne?: string
  }
  piecesConsommees?: Array<{
    piece?: MongoRef | string
  }>
  declencheurIA?: {
    modele?: string
    scoreConfiance?: number
  }
}

type MongoAlerteIA = {
  _id?: string
  id?: string
  niveau: 1 | 2 | 3
  equipement?: MongoRef | string
  description: string
  dateDetection?: string
  scoreConfiance: number
  modele: string
  statut: 'active' | 'treated' | 'ignored' | 'escalated'
  delaiPrevu: string
}

function getToken() {
  if (typeof window === 'undefined') return null
  return window.sessionStorage.getItem('_t')
}

function toDate(value?: string) {
  return value ? value.slice(0, 10) : ''
}

function refId(ref?: MongoRef | string) {
  if (!ref) return ''
  if (typeof ref === 'string') return ref
  return ref.idEquipement ?? ref._id ?? ref.id ?? ''
}

function personName(person?: MongoRef | string) {
  if (!person || typeof person === 'string') return undefined
  return [person.prenom, person.nom].filter(Boolean).join(' ') || undefined
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers = new Headers(init.headers)
  headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  })
  const body = await response.json().catch(() => null)

  if (!response.ok || body?.success === false) {
    throw new Error(body?.message ?? `Erreur de communication ${response.status}`)
  }

  return body as T
}

export const authApi = {
  async login(email: string, password: string) {
    const body = await request<ApiEnvelope<{ token: string; user: ApiUser }>>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(TOKEN_KEY, body.data.token)
      window.localStorage.setItem('gmao-role', body.data.user.role)
      window.localStorage.setItem('gmao-user', JSON.stringify(body.data.user))
    }

    return body.data
  },

  async me() {
    if (typeof window !== 'undefined') {
      const token = window.localStorage.getItem(TOKEN_KEY)
      const localUser = window.localStorage.getItem('gmao-user')

      if (token?.startsWith('local-') && localUser) {
        try {
          const user = JSON.parse(localUser) as ApiUser
          window.localStorage.setItem('gmao-role', user.role)
          return { user }
        } catch {
          window.localStorage.removeItem('gmao-user')
          window.localStorage.removeItem('gmao-role')
        }
      }
    }

    const body = await request<ApiEnvelope<{ user: ApiUser }>>('/auth/me')

    if (typeof window !== 'undefined') {
      window.localStorage.setItem('gmao-role', body.data.user.role)
      window.localStorage.setItem('gmao-user', JSON.stringify(body.data.user))
    }

    return body.data
  },

  logout() {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(TOKEN_KEY)
      window.localStorage.removeItem('gmao-user')
      window.localStorage.removeItem('gmao-role')
    }
  },
}

function mapEquipement(item: MongoEquipement): ApiEquipement {
  return {
    mongoId: item._id ?? item.id,
    idEquipement: item.idEquipement,
    nom: item.nom,
    type: item.type,
    localisation: item.localisation,
    site: item.site ?? '',
    batiment: item.batiment ?? '',
    ligne: item.ligne ?? '',
    etat: item.etat,
    dateInstallation: toDate(item.dateInstallation),
    dateMiseEnService: toDate(item.dateMiseEnService),
    fournisseur: item.fournisseur ?? '',
    marque: item.marque ?? '',
    modele: item.modele ?? '',
    numeroSerie: item.numeroSerie ?? '',
    coutAcquisition: item.coutAcquisition ?? 0,
    valeurNette: item.valeurNette ?? 0,
    mtbf: item.mtbf ?? 0,
    mttr: item.mttr ?? 0,
    disponibilite: item.disponibilite ?? 100,
    nbPannes: item.nbPannes ?? 0,
    tempsArretTotal: item.tempsArretTotal ?? 0,
    planPreventif: item.planPreventif ? {
      frequenceJours: item.planPreventif.frequenceJours ?? 90,
      derniereMaintenance: toDate(item.planPreventif.derniereMaintenance),
      prochaineMaintenance: toDate(item.planPreventif.prochaineMaintenance),
      compliancePct: item.planPreventif.compliancePct ?? 100,
    } : undefined,
    qrCode: item.qrCode ?? '',
    rfidTag: item.rfidTag ?? '',
    documents: item.documents ?? [],
    actif: item.actif ?? true,
  }
}

function mapPiece(item: MongoPiece): ApiPieceDetachee {
  return {
    mongoId: item._id ?? item.id,
    idPiece: item.idPiece,
    nomPiece: item.nomPiece,
    reference: item.reference,
    description: item.description ?? '',
    categorie: item.categorie ?? 'mécanique',
    fournisseur: item.fournisseur ?? '',
    quantiteStock: item.quantiteStock,
    seuilAlerte: item.seuilAlerte,
    seuilCritique: item.seuilCritique ?? 2,
    stockMaximum: item.stockMaximum,
    emplacement: item.emplacement ?? '',
    prixUnitaire: item.prixUnitaire ?? 0,
    prixTotal: item.prixTotal ?? ((item.quantiteStock ?? 0) * (item.prixUnitaire ?? 0)),
    unite: item.unite,
    equipementsCompatibles: item.equipementsCompatibles?.map(refId).filter(Boolean),
    actif: item.actif ?? true,
    historique: item.historique?.map(entry => {
      const technicien = typeof entry.technicien === 'object' ? entry.technicien : undefined
      return {
        date: toDate(entry.date),
        type: entry.type ?? 'consommation',
        quantite: entry.quantite ?? 0,
        observation: entry.observation,
        technicienNom: technicien ? `${technicien.prenom ?? ''} ${technicien.nom ?? ''}`.trim() : undefined,
      }
    }) ?? [],
  }
}

function mapOrdreTravail(item: MongoOrdreTravail): ApiOrdreTravail {
  const equipement = typeof item.equipement === 'object' ? item.equipement : undefined
  const technicien = typeof item.technicien === 'object' ? item.technicien : undefined
  const score = item.declencheurIA?.scoreConfiance

  return {
    mongoId: item._id ?? item.id,
    idOT: item.idOT ?? item._id ?? item.id ?? '',
    typeOT: item.typeOT,
    dateCreation: toDate(item.createdAt),
    datePlanifiee: toDate(item.datePlanifiee),
    statut: item.statut === 'cancelled' ? 'closed' : item.statut,
    priorite: item.priorite,
    equipementId: refId(item.equipement),
    equipementNom: equipement?.nom ?? 'Equipement',
    technicienId: refId(item.technicien),
    technicienNom: personName(technicien),
    description: item.description,
    tempsEstime: item.tempsEstime,
    tempsReel: item.tempsReel,
    causePanne: item.cloture?.causePanne,
    piecesCons: item.piecesConsommees?.map(piece => refId(piece.piece)).filter(Boolean),
    dateCloture: toDate(item.dateCloture),
    declencheurIA: item.declencheurIA?.modele
      ? `${item.declencheurIA.modele}${score ? ` (${Math.round(score * 100)}%)` : ''}`
      : undefined,
  }
}

function mapAlerte(item: MongoAlerteIA): ApiAlerteIA {
  const equipement = typeof item.equipement === 'object' ? item.equipement : undefined

  return {
    mongoId: item._id ?? item.id,
    id: item._id ?? item.id ?? '',
    niveau: item.niveau,
    equipementId: refId(item.equipement),
    equipementNom: equipement?.nom ?? 'Equipement',
    description: item.description,
    dateDetection: toDate(item.dateDetection),
    scoreConfiance: item.scoreConfiance,
    modele: item.modele,
    statut: item.statut,
    delaiPrevu: item.delaiPrevu,
  }
}

export const gmaoApi = {
  // Récupération des equipements paginée et filtrée côté serveur
  async getEquipements(params?: { page?: number; limit?: number; search?: string; type?: string }) {
    const query = new URLSearchParams()
    if (params?.page) query.append('page', params.page.toString())
    if (params?.limit) query.append('limit', params.limit.toString())
    if (params?.search) query.append('search', params.search)
    if (params?.type) query.append('type', params.type)

    const queryString = query.toString() ? `?${query.toString()}` : ''
    const body = await request<PaginatedEnvelope<MongoEquipement>>(`/equipements${queryString}`)
    
    return {
      data: body.data.map(mapEquipement),
      total: body.pagination?.total ?? body.data.length,
      limit: body.pagination?.limit ?? 12,
      page: body.pagination?.page ?? 1
    }
  },

  // Récupération des KPIs calculés en direct par le backend pour une machine
  async getEquipementKPI(id: string) {
    const body = await request<ApiEnvelope<{ mtbf: number; mttr: number; disponibilite: number; nbPannes: number }>>(`/equipements/${id}/kpi`)
    return body.data
  },

  // Récupération de l'historique d'interventions d'un seul equipement
  async getEquipementHistorique(id: string, page = 1) {
    const body = await request<PaginatedEnvelope<MongoOrdreTravail>>(`/equipements/${id}/historique?page=${page}&limit=10`)
    return {
      data: body.data.map(mapOrdreTravail),
      total: body.pagination?.total ?? body.data.length
    }
  },

  async getPieces() {
    const body = await request<PaginatedEnvelope<MongoPiece>>('/pieces?limit=100')
    return body.data.map(mapPiece)
  },

  async getPiece(id: string) {
    const body = await request<ApiEnvelope<{ piece: MongoPiece }>>(`/pieces/${id}`)
    return mapPiece(body.data.piece)
  },

  async getOrdresTravail() {
    const body = await request<PaginatedEnvelope<MongoOrdreTravail>>('/ordres-travail?limit=100')
    return body.data.map(mapOrdreTravail)
  },

  async getPlanningSemaine(offset = 0) {
    const body = await request<ApiEnvelope<{ planning: ApiPlanningRow[]; semaine: { debut: string; fin: string; offset: number } }>>(`/planning/semaine?offset=${offset}`)
    return body.data
  },

  async getDashboardKpi() {
    const body = await request<ApiEnvelope<ApiDashboardKpi>>('/kpi/dashboard')
    return body.data
  },

  async getDisponibilite7j() {
    const body = await request<ApiEnvelope<{ disponibilite7j: Array<{ date: string; label: string; disponibilite: number; tempsArretMin: number; nbPannes: number }> }>>('/kpi/disponibilite-7j')
    return body.data.disponibilite7j
  },

  async getMtbfMttr() {
    const body = await request<ApiEnvelope<{ kpis: Array<{ equipement: { id: string; idEquipement: string; nom: string }; mtbf: number; mttr: number; disponibilite: number; nbPannes: number }> }>>('/kpi/mtbf-mttr')
    return body.data.kpis
  },

  async getCompliance() {
    const body = await request<ApiEnvelope<{ plans: Array<{ plan: { id: string; idPlan: string; nom: string }; equipement?: { nom?: string; idEquipement?: string }; compliancePct: number }>; complianceMoyenne: number }>>('/kpi/compliance')
    return body.data
  },

  async getRepartitionOT() {
    const body = await request<ApiEnvelope<{ parType: Array<{ _id: string; count: number }>; parPriorite: Array<{ _id: string; count: number }>; parStatut: Array<{ _id: string; count: number }>; evolution7j: Array<{ _id: string; count: number }> }>>('/kpi/repartition-ot')
    return body.data
  },

  async getParetoPannes() {
    const body = await request<ApiEnvelope<{ pareto: ApiParetoPanne[]; total: number }>>('/kpi/pareto-pannes')
    return body.data
  },

  async getCouts() {
    const body = await request<ApiEnvelope<{ coutTotal: { total: number; mainOeuvre: number; pieces: number }; periode: string }>>('/kpi/couts')
    return body.data
  },

  async getCapteurs() {
    const body = await request<ApiEnvelope<{ capteurs: ApiCapteurIoT[]; count: number }>>('/capteurs')
    return body.data.capteurs
  },

  async createOrdreTravail(payload: CreateOrdreTravailPayload) {
    const body = await request<ApiEnvelope<{ ot: MongoOrdreTravail }>>('/ordres-travail', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return mapOrdreTravail(body.data.ot)
  },

  async updateOrdreTravail(id: string, payload: UpdateOrdreTravailPayload) {
    const body = await request<ApiEnvelope<{ ot: MongoOrdreTravail }>>(`/ordres-travail/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return mapOrdreTravail(body.data.ot)
  },

  async deleteOrdreTravail(id: string) {
    await request<ApiEnvelope<Record<string, never>>>(`/ordres-travail/${id}`, {
      method: 'DELETE',
    })
  },

  async demarrerOrdreTravail(id: string) {
    const body = await request<ApiEnvelope<{ ot: MongoOrdreTravail }>>(`/ordres-travail/${id}/demarrer`, {
      method: 'PUT',
      body: JSON.stringify({}),
    })
    return mapOrdreTravail(body.data.ot)
  },

  async cloturerOrdreTravail(id: string, payload: { resultat?: string; causePanne?: string; travailRealise?: string; recommandations?: string; tempsReel?: number }) {
    const body = await request<ApiEnvelope<{ ot: MongoOrdreTravail }>>(`/ordres-travail/${id}/cloturer`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return mapOrdreTravail(body.data.ot)
  },

  async escaladerOrdreTravail(id: string, motif: string) {
    const body = await request<ApiEnvelope<{ ot: MongoOrdreTravail }>>(`/ordres-travail/${id}/escalader`, {
      method: 'PUT',
      body: JSON.stringify({ motif }),
    })
    return mapOrdreTravail(body.data.ot)
  },


  async createEquipement(payload: CreateEquipementPayload) {
    const body = await request<ApiEnvelope<{ equipement: MongoEquipement }>>('/equipements', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return mapEquipement(body.data.equipement)
  },

  async updateEquipement(id: string, payload: CreateEquipementPayload) {
    const body = await request<ApiEnvelope<{ equipement: MongoEquipement }>>(`/equipements/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return mapEquipement(body.data.equipement)
  },

  async deleteEquipement(id: string) {
    await request<ApiEnvelope<Record<string, never>>>(`/equipements/${id}`, { method: 'DELETE' })
  },

  async createPiece(payload: CreatePiecePayload) {
    const body = await request<ApiEnvelope<{ piece: MongoPiece }>>('/pieces', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return mapPiece(body.data.piece)
  },

  async reapprovisionnerPiece(id: string, quantite: number) {
    const body = await request<ApiEnvelope<{ piece: MongoPiece }>>(`/pieces/${id}/reapprovisionner`, {
      method: 'PUT',
      body: JSON.stringify({ quantite }),
    })
    return mapPiece(body.data.piece)
  },

  async consommerPiece(id: string, quantite: number) {
    const body = await request<ApiEnvelope<{ piece: MongoPiece }>>(`/pieces/${id}/consommer`, {
      method: 'PUT',
      body: JSON.stringify({ quantite }),
    })
    return mapPiece(body.data.piece)
  },

  async commanderPiece(id: string, quantite: number) {
    const body = await request<ApiEnvelope<{ piece: MongoPiece }>>(`/pieces/${id}/commander`, {
      method: 'PUT',
      body: JSON.stringify({ quantite }),
    })
    return mapPiece(body.data.piece)
  },

  async updatePiece(id: string, payload: CreatePiecePayload) {
    const body = await request<ApiEnvelope<{ piece: MongoPiece }>>(`/pieces/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return mapPiece(body.data.piece)
  },

  async deletePiece(id: string) {
    await request<ApiEnvelope<Record<string, never>>>(`/pieces/${id}`, {
      method: 'DELETE',
    })
  },

  async updatePieceStock(id: string, quantiteStock: number) {
    const body = await request<ApiEnvelope<{ piece: MongoPiece }>>(`/pieces/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ quantiteStock }),
    })
    return mapPiece(body.data.piece)
  },

  async getAlertes() {
    const body = await request<PaginatedEnvelope<MongoAlerteIA>>('/alertes?limit=100')
    return body.data.map(mapAlerte)
  },

  async ignorerAlerte(id: string) {
    const body = await request<ApiEnvelope<{ alerte: MongoAlerteIA }>>(`/alertes/${id}/ignorer`, {
      method: 'PUT',
      body: JSON.stringify({}),
    })
    return mapAlerte(body.data.alerte)
  },

  async creerOTDepuisAlerte(id: string) {
    const body = await request<ApiEnvelope<{ ot: MongoOrdreTravail; alerte: MongoAlerteIA }>>(`/alertes/${id}/creer-ot`, {
      method: 'POST',
      body: JSON.stringify({}),
    })
    return {
      ot: mapOrdreTravail(body.data.ot),
      alerte: mapAlerte(body.data.alerte),
    }
  },

  async getTechniciens() {
    const body = await request<ApiEnvelope<{ techniciens: ApiUser[]; count: number }>>('/users/techniciens')
    return body.data.techniciens
  },

  async createTechnicien(payload: CreateTechnicienPayload) {
    const body = await request<ApiEnvelope<{ user: ApiUser; credentials: { email: string; password: string } }>>('/users/techniciens', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return body.data
  },

  async updateTechnicien(id: string, payload: Partial<CreateTechnicienPayload>) {
    const body = await request<ApiEnvelope<{ user: ApiUser }>>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return body.data.user
  },

  async updateResponsable(id: string, payload: Partial<CreateResponsablePayload>) {
    const body = await request<ApiEnvelope<{ user: ApiUser }>>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return body.data.user
  },
  async getResponsables() {
    const body = await request<ApiEnvelope<{ responsables: ApiUser[]; count: number }>>('/users/responsables')
    return body.data.responsables
  },

  async createResponsable(payload: CreateResponsablePayload) {
    const body = await request<ApiEnvelope<{ user: ApiUser; credentials: { email: string; password: string } }>>('/users/responsables', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return body.data
  },

  async deleteTechnicien(id: string) {
    await request<ApiEnvelope<Record<string, never>>>(`/users/${id}`, {
      method: 'DELETE',
    })
  },

  async deleteResponsable(id: string) {
    await request<ApiEnvelope<Record<string, never>>>(`/users/${id}`, {
      method: 'DELETE',
    })
  },

  async getNotifications() {
    const body = await request<ApiEnvelope<{ notifications: ApiNotification[]; count: number; unread: number }>>('/notifications')
    return body.data
  },

  async markNotificationRead(id: string) {
    const body = await request<ApiEnvelope<{ notification: ApiNotification }>>(`/notifications/${id}/read`, {
      method: 'PUT',
      body: JSON.stringify({}),
    })
    return body.data.notification
  },
  async deleteNotification(id: string) {
    await request<ApiEnvelope<{ deleted: boolean }>>(`/notifications/${id}/delete`, {
      method: 'PUT',
      body: JSON.stringify({}),
    })
  },

  async getRcas() {
    const body = await request<ApiEnvelope<{ rcas: ApiRca[]; count: number }>>('/rca')
    return body.data.rcas
  },

  async createRca(payload: RcaPayload) {
    const body = await request<ApiEnvelope<{ rca: ApiRca }>>('/rca', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return body.data.rca
  },

  async updateRca(id: string, payload: RcaPayload) {
    const body = await request<ApiEnvelope<{ rca: ApiRca }>>(`/rca/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return body.data.rca
  },

  async deleteRca(id: string) {
    await request<ApiEnvelope<Record<string, never>>>(`/rca/${id}`, { method: 'DELETE' })
  },
  async getWeibullAnalyses() {
    const body = await request<ApiEnvelope<{ analyses: ApiWeibull[]; count: number }>>('/weibull')
    return body.data.analyses
  },

  async createWeibullAnalysis(payload: WeibullPayload) {
    const body = await request<ApiEnvelope<{ analyse: ApiWeibull }>>('/weibull', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return body.data.analyse
  },

  async deleteWeibullAnalysis(id: string) {
    await request<ApiEnvelope<Record<string, never>>>(`/weibull/${id}`, { method: 'DELETE' })
  },
  async getGmaoAvancee() {
    const body = await request<ApiEnvelope<ApiGmaoAvancee>>('/gmao-avancee')
    return body.data
  },

  async createAnalysePanne(payload: Record<string, unknown>) {
    const body = await request<ApiEnvelope<{ analyse: ApiGmaoAvancee['analyses'][number] }>>('/gmao-avancee/analyses', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return body.data.analyse
  },

  async updateAnalysePanne(id: string, payload: Record<string, unknown>) {
    const body = await request<ApiEnvelope<{ analyse: ApiGmaoAvancee['analyses'][number] }>>(`/gmao-avancee/analyses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return body.data.analyse
  },

  async deleteAnalysePanne(id: string) {
    await request<ApiEnvelope<Record<string, never>>>(`/gmao-avancee/analyses/${id}`, { method: 'DELETE' })
  },

  async createPlanPreventif(payload: Record<string, unknown>) {
    const body = await request<ApiEnvelope<{ plan: ApiPlanPreventif }>>('/planning/preventif', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return body.data.plan
  },

  async updatePlanPreventif(id: string, payload: Record<string, unknown>) {
    const body = await request<ApiEnvelope<{ plan: ApiPlanPreventif }>>(`/planning/preventif/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return body.data.plan
  },

  async deletePlanPreventif(id: string) {
    await request<ApiEnvelope<Record<string, never>>>(`/planning/preventif/${id}`, { method: 'DELETE' })
  },

  async genererOTPreventif(id: string) {
    const body = await request<ApiEnvelope<{ plan: ApiPlanPreventif; ot: MongoOrdreTravail }>>(`/planning/preventif/${id}/generer-ot`, {
      method: 'POST',
      body: JSON.stringify({}),
    })
    return {
      plan: body.data.plan,
      ot: mapOrdreTravail(body.data.ot),
    }
  },

  async createConformite(payload: Record<string, unknown>) {
    const body = await request<ApiEnvelope<{ conformite: ApiGmaoAvancee['conformites'][number] }>>('/gmao-avancee/conformites', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return body.data.conformite
  },

  async deleteConformite(id: string) {
    await request<ApiEnvelope<Record<string, never>>>(`/gmao-avancee/conformites/${id}`, { method: 'DELETE' })
  },
}










