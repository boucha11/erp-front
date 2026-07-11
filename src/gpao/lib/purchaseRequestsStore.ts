import { DEMANDES_EQUIPEMENT } from '@/gpao/lib/data';
import type { DemandeEquipement, StatutDemandeEquipement } from '@/gpao/types';

const STORAGE_KEY = 'gpao_purchase_requests';
export const PURCHASE_REQUESTS_EVENT = 'gpao_purchase_requests_changed';

export function getPurchaseRequests(): DemandeEquipement[] {
  if (typeof window === 'undefined') return DEMANDES_EQUIPEMENT;
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    savePurchaseRequests(DEMANDES_EQUIPEMENT);
    return DEMANDES_EQUIPEMENT;
  }
  try {
    return JSON.parse(stored) as DemandeEquipement[];
  } catch {
    savePurchaseRequests(DEMANDES_EQUIPEMENT);
    return DEMANDES_EQUIPEMENT;
  }
}

export function savePurchaseRequests(requests: DemandeEquipement[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
  window.dispatchEvent(new Event(PURCHASE_REQUESTS_EVENT));
}

export function countAdminPurchaseAlerts(requests = getPurchaseRequests()) {
  return requests.filter((request) => request.statut === 'En attente' || request.statut === 'En revue').length;
}

export function getUserPurchaseAlerts(email: string, requests = getPurchaseRequests()) {
  return requests.filter((request) =>
    request.demandeurEmail === email &&
    (request.statut === 'Acceptée' || request.statut === 'Refusée')
  );
}

export function updatePurchaseRequestStatus(id: string, statut: StatutDemandeEquipement) {
  const next = getPurchaseRequests().map((request) => request.id === id ? { ...request, statut } : request);
  savePurchaseRequests(next);
  return next;
}
