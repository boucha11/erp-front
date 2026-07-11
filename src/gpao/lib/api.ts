import type { CentreCharge, DemandeEquipement, Machine, StatutDemandeEquipement } from '@/gpao/types';

const API_ROOT = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
const API_URL = (process.env.NEXT_PUBLIC_GPAO_API_URL || `${API_ROOT}/gpao`).replace(/\/$/, '');

export interface BackendUser {
  _id?: string;
  id?: string;
  email: string;
  nom: string;
  prenom: string;
  role: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: BackendUser;
}

interface BackendEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
  token?: string;
  accessToken?: string;
  refreshToken?: string;
  user?: BackendUser;
  timestamp?: string;
}

interface BackendEquipement {
  _id?: string;
  id?: string;
  idEquipement?: string;
  nom?: string;
  type?: string;
  localisation?: string;
  ligne?: string;
  etat?: 'operational' | 'maintenance' | 'failure' | 'standby' | string;
  disponibilite?: number;
  coutAcquisition?: number;
  actif?: boolean;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = typeof window !== 'undefined' ? sessionStorage.getItem('gmao_access_token') : null;
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || data.message || 'Erreur API backend');
  }
  return ((data && typeof data === 'object' && 'data' in data) ? data.data : data) as T;
}

function statusFromBackend(etat?: BackendEquipement['etat']): Machine['statut'] {
  if (etat === 'maintenance') return 'En maintenance';
  if (etat === 'failure') return 'En panne';
  if (etat === 'standby') return 'ArrÃªt';
  return 'En service';
}

function statusToBackend(statut?: Machine['statut']) {
  if (statut === 'En maintenance') return 'maintenance';
  if (statut === 'En panne') return 'failure';
  if (statut === 'ArrÃªt') return 'standby';
  return 'operational';
}

function toMachine(equipement: BackendEquipement): Machine {
  return {
    mongoId: equipement._id || equipement.id,
    idMachine: equipement.idEquipement || equipement.id || equipement._id || 'MACHINE',
    nom: equipement.nom || 'Machine',
    statut: statusFromBackend(equipement.etat),
    centreCharge: equipement.localisation || equipement.ligne || equipement.type || 'Atelier',
    trs: typeof equipement.disponibilite === 'number' ? equipement.disponibilite : 0,
    heuresTravaillees: 0,
    coutHoraire: 0,
    payeTotal: 0,
    piecesProduites: 0,
  };
}

function toEquipement(machine: Omit<Machine, 'mongoId'>) {
  return {
    idEquipement: machine.idMachine,
    nom: machine.nom,
    type: 'Machine-outil',
    localisation: machine.centreCharge || 'Atelier',
    etat: statusToBackend(machine.statut),
    disponibilite: machine.trs || 0,
    dateInstallation: new Date().toISOString(),
    actif: true,
  };
}

function groupCentres(machines: Machine[]): CentreCharge[] {
  const grouped = new Map<string, Machine[]>();
  machines.forEach((machine) => {
    const key = machine.centreCharge || 'Atelier';
    grouped.set(key, [...(grouped.get(key) || []), machine]);
  });
  return Array.from(grouped.entries()).map(([nom, items], index) => ({
    idCentre: `CC-${String(index + 1).padStart(3, '0')}`,
    nom,
    capacite: Math.max(40, items.length * 48),
    machines: items,
  }));
}

export const gmaoApi = {
  baseUrl: API_URL,
  async login(email: string, password: string) {
    const data = await request<BackendEnvelope<{ token?: string; accessToken?: string; refreshToken?: string; user: BackendUser }> & { token?: string; user?: BackendUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    const payload = (data.data || data) as { token?: string; accessToken?: string; refreshToken?: string; user?: BackendUser };
    const token = payload.accessToken || payload.token || '';
    return {
      accessToken: token,
      refreshToken: payload.refreshToken || token,
      user: payload.user || { email, nom: 'Utilisateur', prenom: 'Gestion', role: 'manager' },
    } satisfies LoginResponse;
  },
  me() {
    return request<{ user: BackendUser }>('/auth/me').then((data) => data.user || data as unknown as BackendUser);
  },
  health() {
    return request<{ success?: boolean; status?: string; module?: string; message?: string; version?: string; timestamp?: string }>('/health').then((data) => ({
      status: data.status || (data.success ? 'ok' : 'unknown'),
      module: data.module || data.message || `Gestion Production ${data.version || ''}`.trim(),
      timestamp: data.timestamp || new Date().toISOString(),
    }));
  },
  async equipements() {
    const data = await request<Machine[]>('/machines');
    const list = Array.isArray(data) ? data : [];
    return { data: list, pagination: { total: list.length } };
  },
  async machines() {
    const data = await request<Machine[]>('/machines');
    return { data: Array.isArray(data) ? data : [] };
  },
  async createMachine(machine: Omit<Machine, 'mongoId'>) {
    return request<Machine>('/machines', {
      method: 'POST',
      body: JSON.stringify(machine),
    });
  },
  async machineDetails(id: string) {
    return request<{ machine: Machine; historique: unknown[]; ordres: Array<Record<string, unknown>> }>(`/machines/${id}`);
  },
  async centresCharge() {
    const data = await request<CentreCharge[]>('/centres-charge');
    return { data: Array.isArray(data) ? data : [] };
  },
  async createCentreCharge(centre: Omit<CentreCharge, 'machines'>) {
    return request<CentreCharge>('/centres-charge', {
      method: 'POST',
      body: JSON.stringify(centre),
    });
  },
  createOrdreTravail(payload: { idMachine: string; machineMongoId?: string; machineNom?: string; centreCharge?: string; titre: string; description?: string; priorite?: string }) {
    return request<Record<string, unknown>>('/ordres-travail', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  demandesEquipement(params = '') {
    return request<DemandeEquipement[]>(`/demandes-equipement${params}`).then((data) => ({
      data: Array.isArray(data) ? data : [],
      total: Array.isArray(data) ? data.length : 0,
    }));
  },
  createDemandeEquipement(payload: Omit<DemandeEquipement, 'id' | 'dateDemande' | 'statut'> & Partial<Pick<DemandeEquipement, 'id' | 'dateDemande' | 'statut'>>) {
    return request<DemandeEquipement>('/demandes-equipement', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateDemandeEquipementStatus(id: string, statut: StatutDemandeEquipement) {
    return request<DemandeEquipement>(`/demandes-equipement/${encodeURIComponent(id)}/statut`, {
      method: 'PATCH',
      body: JSON.stringify({ statut }),
    });
  },
};
