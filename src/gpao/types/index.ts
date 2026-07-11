// ── GPAO Types ──────────────────────────────────────────────────────────────

export type UserRole =
  | 'responsable_production'
  | 'planificateur'
  | 'operateur_atelier'
  | 'responsable_qualite'
  | 'administrateur_erp'
  | 'responsable_maintenance'
  | 'technicien_maintenance';

export interface User {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  role: UserRole;
  password?: string;
  active?: boolean;
  lastLogin?: string;
  avatar?: string;
}

export type Priorite = 'Critique' | 'Élevée' | 'Moyenne';
export type StatutOF = 'Planifié' | 'En cours' | 'Terminé' | 'Clôturé' | 'En attente';
export type StatutOT = 'Ouvert' | 'En cours' | 'Clôturé' | 'Urgent';

export interface Produit {
  idProduit: string;
  nom: string;
  description: string;
  prixStandard: number;
  unite: string;
}

export interface MatierePremiere {
  idMP: string;
  nom: string;
  unite: string;
  stockDisponible: number;
}

export interface LigneBOM {
  idLigne: string;
  matiere: MatierePremiere;
  quantite: number;
}

export interface Nomenclature {
  idBOM: string;
  produit: string;
  version: string;
  dateCreation: string;
  coutStandard: number;
  lignes: LigneBOM[];
}

export interface Operation {
  idOperation: string;
  nom: string;
  tempsExecution: number; // minutes
  centreCharge: string;
}

export interface GammeFabrication {
  idGamme: string;
  produit: string;
  nom: string;
  version: string;
  operations: Operation[];
}

export interface Machine {
  mongoId?: string;
  idMachine: string;
  nom: string;
  statut: 'En service' | 'En panne' | 'En maintenance' | 'Arrêt';
  centreCharge: string;
  trs?: number;
  heuresTravaillees?: number;
  coutHoraire?: number;
  payeTotal?: number;
  operateurId?: string;
  piecesProduites?: number;
}

export interface CentreCharge {
  idCentre: string;
  nom: string;
  capacite: number;
  machines: Machine[];
}

export interface OrdreFabrication {
  idOF: string;
  produit: string;
  dateCreation: string;
  dateDebut: string;
  dateFin: string;
  quantite: number;
  statut: StatutOF;
  avancement: number; // %
  coutReel?: number;
  coutStandard?: number;
}

export interface ControleQualite {
  idControle: string;
  idOF: string;
  dateControle: string;
  resultat: 'Conforme' | 'Non-conforme' | 'En attente';
  observations?: string;
}

export interface NonConformite {
  id: string;
  idOF: string;
  produit: string;
  date: string;
  cause: string;
  statut: 'Ouverte' | 'En cours' | 'Clôturée';
  actionsCorrectives?: string;
}

export interface Stock {
  idStock: string;
  produit: string;
  type: 'MP' | 'WIP' | 'PF';
  quantite: number;
  emplacement: string;
  seuilAlerte: number;
}

export interface KPIProduction {
  trs: number;
  tauxService: number;
  tauxRebuts: number;
  tauxCharge: number;
  mapePrevi: number;
}

export interface KPIQualite {
  tauxConformite: number;
  nbNonConformites: number;
  tauxRebuts: number;
  coutNonQualite: number;
}

export interface MainOeuvre {
  id: string;
  nom: string;
  prenom: string;
  poste: string;
  equipe: string;
  machineId: string;
  heuresSemaine: number;
  tauxHoraire: number;
  piecesProduites: number;
  piecesRebutees: number;
  presence: number;
  statut: 'Actif' | 'Repos' | 'Formation';
}

export type StatutDemandeEquipement = 'En attente' | 'En revue' | 'Acceptée' | 'Refusée';

export interface DemandeEquipement {
  id: string;
  demandeur: string;
  demandeurEmail?: string;
  equipement: string;
  machineCible: string;
  quantite: number;
  coutEstime: number;
  priorite: Priorite;
  statut: StatutDemandeEquipement;
  dateDemande: string;
  justification: string;
}
