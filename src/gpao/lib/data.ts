import type {
  User, Nomenclature, GammeFabrication, OrdreFabrication,
  Machine, CentreCharge, Stock, ControleQualite, NonConformite,
  MainOeuvre, DemandeEquipement
} from '@/gpao/types';

export const CURRENT_USER: User = {
  id: 'u1',
  nom: 'Benali',
  prenom: 'Karim',
  email: 'k.benali@erp.com',
  role: 'responsable_production',
};

export const ADMIN_ACCOUNT = {
  email: 'admin@erp.local',
  password: 'Admin@2025!',
  role: 'administrateur_erp' as const,
  user: { prenom: 'ERP', nom: 'Admin' },
};

export const USERS: User[] = [
  { id: 'u1', nom: 'Benali', prenom: 'Karim', email: 'k.benali@erp.com', role: 'responsable_production' },
  { id: 'u2', nom: 'Mansouri', prenom: 'Sami', email: 's.mansouri@erp.com', role: 'planificateur' },
  { id: 'u3', nom: 'Hamdi', prenom: 'Mohamed', email: 'm.hamdi@erp.com', role: 'operateur_atelier' },
  { id: 'u4', nom: 'Saidi', prenom: 'Fatma', email: 'f.saidi@erp.com', role: 'responsable_qualite' },
  { id: 'u5', nom: 'Admin', prenom: 'ERP', email: 'admin@erp.com', role: 'administrateur_erp' },
];

export const NOMENCLATURES: Nomenclature[] = [
  {
    idBOM: 'BOM-001', produit: 'Moteur A200', version: 'v2.1',
    dateCreation: '2024-01-15', coutStandard: 1250,
    lignes: [
      { idLigne: 'L1', matiere: { idMP: 'MP01', nom: 'Acier S355', unite: 'kg', stockDisponible: 500 }, quantite: 12 },
      { idLigne: 'L2', matiere: { idMP: 'MP02', nom: 'Roulement SKF', unite: 'pcs', stockDisponible: 80 }, quantite: 4 },
      { idLigne: 'L3', matiere: { idMP: 'MP03', nom: 'Joint torique', unite: 'pcs', stockDisponible: 200 }, quantite: 8 },
    ]
  },
  {
    idBOM: 'BOM-002', produit: 'Pompe B150', version: 'v1.3',
    dateCreation: '2024-02-10', coutStandard: 890,
    lignes: [
      { idLigne: 'L4', matiere: { idMP: 'MP04', nom: 'Fonte GG25', unite: 'kg', stockDisponible: 300 }, quantite: 8 },
      { idLigne: 'L5', matiere: { idMP: 'MP05', nom: 'Vis M8 inox', unite: 'pcs', stockDisponible: 1200 }, quantite: 24 },
    ]
  },
  {
    idBOM: 'BOM-003', produit: 'Réducteur C300', version: 'v3.0',
    dateCreation: '2024-03-05', coutStandard: 2100,
    lignes: [
      { idLigne: 'L6', matiere: { idMP: 'MP06', nom: 'Engrenage Z48', unite: 'pcs', stockDisponible: 40 }, quantite: 2 },
      { idLigne: 'L7', matiere: { idMP: 'MP07', nom: 'Huile ISO 220', unite: 'L', stockDisponible: 150 }, quantite: 3 },
    ]
  },
];

export const GAMMES: GammeFabrication[] = [
  {
    idGamme: 'G-001', produit: 'Moteur A200', nom: 'Gamme Assemblage A200', version: 'v1.0',
    operations: [
      { idOperation: 'OP10', nom: 'Usinage carter', tempsExecution: 45, centreCharge: 'Tour CNC-01' },
      { idOperation: 'OP20', nom: 'Montage roulements', tempsExecution: 30, centreCharge: 'Atelier montage' },
      { idOperation: 'OP30', nom: 'Bobinage stator', tempsExecution: 60, centreCharge: 'Bobinage' },
      { idOperation: 'OP40', nom: 'Assemblage final', tempsExecution: 40, centreCharge: 'Ligne assemblage' },
      { idOperation: 'OP50', nom: 'Test électrique', tempsExecution: 20, centreCharge: 'Banc test' },
    ]
  },
  {
    idGamme: 'G-002', produit: 'Pompe B150', nom: 'Gamme Pompe B150', version: 'v2.0',
    operations: [
      { idOperation: 'OP10', nom: 'Fonderie corps', tempsExecution: 120, centreCharge: 'Fonderie' },
      { idOperation: 'OP20', nom: 'Usinage alésage', tempsExecution: 55, centreCharge: 'Fraiseuse CNC-02' },
      { idOperation: 'OP30', nom: 'Assemblage roue', tempsExecution: 25, centreCharge: 'Atelier montage' },
    ]
  },
];

export const ORDRES_FABRICATION: OrdreFabrication[] = [
  { idOF: 'OF-2401', produit: 'Moteur A200', dateCreation: '2024-04-01', dateDebut: '2024-04-03', dateFin: '2024-04-08', quantite: 50, statut: 'En cours', avancement: 65, coutReel: 42000, coutStandard: 62500 },
  { idOF: 'OF-2402', produit: 'Pompe B150', dateCreation: '2024-04-02', dateDebut: '2024-04-05', dateFin: '2024-04-10', quantite: 30, statut: 'Planifié', avancement: 0, coutStandard: 26700 },
  { idOF: 'OF-2403', produit: 'Réducteur C300', dateCreation: '2024-04-03', dateDebut: '2024-04-06', dateFin: '2024-04-12', quantite: 20, statut: 'En cours', avancement: 30, coutReel: 18000, coutStandard: 42000 },
  { idOF: 'OF-2404', produit: 'Moteur A200', dateCreation: '2024-03-20', dateDebut: '2024-03-22', dateFin: '2024-03-28', quantite: 40, statut: 'Terminé', avancement: 100, coutReel: 51000, coutStandard: 50000 },
  { idOF: 'OF-2405', produit: 'Pompe B150', dateCreation: '2024-04-08', dateDebut: '2024-04-15', dateFin: '2024-04-20', quantite: 25, statut: 'En attente', avancement: 0, coutStandard: 22250 },
];

export const MACHINES: Machine[] = [
  { idMachine: 'M01', nom: 'Tour CNC-01', statut: 'En service', centreCharge: 'Usinage', trs: 87, heuresTravaillees: 38, coutHoraire: 18, payeTotal: 684, operateurId: 'mo1', piecesProduites: 420 },
  { idMachine: 'M02', nom: 'Fraiseuse CNC-02', statut: 'En service', centreCharge: 'Usinage', trs: 82, heuresTravaillees: 34, coutHoraire: 17, payeTotal: 578, operateurId: 'mo2', piecesProduites: 310 },
  { idMachine: 'M03', nom: 'Presse P300', statut: 'En panne', centreCharge: 'Presse', trs: 0, heuresTravaillees: 8, coutHoraire: 16, payeTotal: 128, operateurId: 'mo3', piecesProduites: 60 },
  { idMachine: 'M04', nom: 'Robot Soudure R1', statut: 'En service', centreCharge: 'Soudure', trs: 91, heuresTravaillees: 41, coutHoraire: 19, payeTotal: 779, operateurId: 'mo4', piecesProduites: 520 },
  { idMachine: 'M05', nom: 'Banc Test BT-01', statut: 'En maintenance', centreCharge: 'Test', trs: 0, heuresTravaillees: 12, coutHoraire: 15, payeTotal: 180, operateurId: 'mo5', piecesProduites: 95 },
  { idMachine: 'M06', nom: 'Ligne Assemblage L1', statut: 'En service', centreCharge: 'Assemblage', trs: 78, heuresTravaillees: 36, coutHoraire: 16, payeTotal: 576, operateurId: 'mo6', piecesProduites: 740 },
];

export const MAIN_OEUVRE: MainOeuvre[] = [
  { id: 'mo1', nom: 'Hamdi', prenom: 'Mohamed', poste: 'Operateur CNC', equipe: 'Equipe A', machineId: 'M01', heuresSemaine: 38, tauxHoraire: 18, piecesProduites: 420, piecesRebutees: 9, presence: 98, statut: 'Actif' },
  { id: 'mo2', nom: 'Ammar', prenom: 'Nadia', poste: 'Regleuse fraisage', equipe: 'Equipe A', machineId: 'M02', heuresSemaine: 34, tauxHoraire: 17, piecesProduites: 310, piecesRebutees: 5, presence: 94, statut: 'Actif' },
  { id: 'mo3', nom: 'Mansouri', prenom: 'Ali', poste: 'Conducteur presse', equipe: 'Equipe B', machineId: 'M03', heuresSemaine: 8, tauxHoraire: 16, piecesProduites: 60, piecesRebutees: 2, presence: 80, statut: 'Formation' },
  { id: 'mo4', nom: 'Saidi', prenom: 'Yassine', poste: 'Soudeur robot', equipe: 'Equipe C', machineId: 'M04', heuresSemaine: 41, tauxHoraire: 19, piecesProduites: 520, piecesRebutees: 4, presence: 100, statut: 'Actif' },
  { id: 'mo5', nom: 'Kacem', prenom: 'Lina', poste: 'Technicienne test', equipe: 'Equipe B', machineId: 'M05', heuresSemaine: 12, tauxHoraire: 15, piecesProduites: 95, piecesRebutees: 1, presence: 88, statut: 'Repos' },
  { id: 'mo6', nom: 'Bouzid', prenom: 'Rami', poste: 'Chef ligne assemblage', equipe: 'Equipe A', machineId: 'M06', heuresSemaine: 36, tauxHoraire: 16, piecesProduites: 740, piecesRebutees: 14, presence: 96, statut: 'Actif' },
];

export const DEMANDES_EQUIPEMENT: DemandeEquipement[] = [
  { id: 'REQ-001', demandeur: 'Karim Benali', equipement: 'Broche de rechange CNC', machineCible: 'Tour CNC-01', quantite: 1, coutEstime: 4200, priorite: 'Élevée', statut: 'En revue', dateDemande: '2026-05-20', justification: 'Reduire le risque d arret sur la cellule usinage.' },
  { id: 'REQ-002', demandeur: 'Sonia Trabelsi', equipement: 'Capteur vibration IoT', machineCible: 'Fraiseuse CNC-02', quantite: 3, coutEstime: 1350, priorite: 'Moyenne', statut: 'Acceptée', dateDemande: '2026-05-18', justification: 'Suivi preventif TRS et detection derive.' },
  { id: 'REQ-003', demandeur: 'Mohamed Hamdi', equipement: 'Kit outillage presse', machineCible: 'Presse P300', quantite: 1, coutEstime: 980, priorite: 'Critique', statut: 'En attente', dateDemande: '2026-05-22', justification: 'Relancer la production apres panne mecanique.' },
  { id: 'REQ-004', demandeur: 'Fatma Saidi', equipement: 'Gabarit controle qualite', machineCible: 'Banc Test BT-01', quantite: 2, coutEstime: 760, priorite: 'Moyenne', statut: 'Refusée', dateDemande: '2026-05-12', justification: 'Controle manuel deja couvert par stock existant.' },
];

export const CENTRES_CHARGE: CentreCharge[] = [
  { idCentre: 'CC01', nom: 'Usinage', capacite: 160, machines: MACHINES.filter(m => m.centreCharge === 'Usinage') },
  { idCentre: 'CC02', nom: 'Assemblage', capacite: 200, machines: MACHINES.filter(m => m.centreCharge === 'Assemblage') },
  { idCentre: 'CC03', nom: 'Soudure', capacite: 120, machines: MACHINES.filter(m => m.centreCharge === 'Soudure') },
  { idCentre: 'CC04', nom: 'Test', capacite: 80, machines: MACHINES.filter(m => m.centreCharge === 'Test') },
];

export const STOCKS: Stock[] = [
  { idStock: 'S01', produit: 'Acier S355', type: 'MP', quantite: 480, emplacement: 'Zone A-01', seuilAlerte: 100 },
  { idStock: 'S02', produit: 'Roulement SKF', type: 'MP', quantite: 65, emplacement: 'Zone B-03', seuilAlerte: 80 },
  { idStock: 'S03', produit: 'Moteur A200 WIP', type: 'WIP', quantite: 32, emplacement: 'Atelier', seuilAlerte: 5 },
  { idStock: 'S04', produit: 'Moteur A200 PF', type: 'PF', quantite: 18, emplacement: 'Dépôt PF', seuilAlerte: 10 },
  { idStock: 'S05', produit: 'Pompe B150 PF', type: 'PF', quantite: 7, emplacement: 'Dépôt PF', seuilAlerte: 5 },
  { idStock: 'S06', produit: 'Fonte GG25', type: 'MP', quantite: 90, emplacement: 'Zone A-02', seuilAlerte: 150 },
];

export const CONTROLES: ControleQualite[] = [
  { idControle: 'CQ-001', idOF: 'OF-2401', dateControle: '2024-04-06', resultat: 'Conforme', observations: 'Tous paramètres OK' },
  { idControle: 'CQ-002', idOF: 'OF-2403', dateControle: '2024-04-07', resultat: 'Non-conforme', observations: 'Jeu roulement hors tolérance' },
  { idControle: 'CQ-003', idOF: 'OF-2404', dateControle: '2024-03-28', resultat: 'Conforme', observations: 'RAS' },
];

export const NON_CONFORMITES: NonConformite[] = [
  { id: 'NC-001', idOF: 'OF-2403', produit: 'Réducteur C300', date: '2024-04-07', cause: 'Jeu roulement hors tolérance', statut: 'En cours', actionsCorrectives: 'Remplacement roulements + re-contrôle' },
  { id: 'NC-002', idOF: 'OF-2401', produit: 'Moteur A200', date: '2024-04-05', cause: 'Rayure carter', statut: 'Clôturée', actionsCorrectives: 'Retouche polissage effectuée' },
];

export const CHART_TRS = [
  { jour: 'Lun', trs: 85 }, { jour: 'Mar', trs: 88 }, { jour: 'Mer', trs: 79 },
  { jour: 'Jeu', trs: 91 }, { jour: 'Ven', trs: 86 }, { jour: 'Sam', trs: 82 },
];

export const CHART_PRODUCTION = [
  { mois: 'Jan', produit: 180, rebut: 5 }, { mois: 'Fév', produit: 210, rebut: 8 },
  { mois: 'Mar', produit: 195, rebut: 4 }, { mois: 'Avr', produit: 230, rebut: 6 },
];

export const ROLE_LABELS: Record<string, string> = {
  responsable_production: 'Responsable Production',
  planificateur: 'Planificateur',
  operateur_atelier: 'Operateur Atelier',
  responsable_qualite: 'Responsable Qualité',
  administrateur_erp: 'Administrateur ERP',
};

export const ROLE_COLORS: Record<string, string> = {
  responsable_production: 'bg-blue-100 text-blue-800',
  planificateur: 'bg-indigo-100 text-indigo-800',
  operateur_atelier: 'bg-green-100 text-green-800',
  responsable_qualite: 'bg-orange-100 text-orange-800',
  administrateur_erp: 'bg-purple-100 text-purple-800',
};
