export type OTType    = 'corrective'|'preventive'|'predictive'|'regulatory'
export type OTStatus  = 'open'|'in_progress'|'closed'|'escalated'|'planned'
export type Priority  = 'critical'|'high'|'normal'|'low'
export type EqStatus  = 'operational'|'maintenance'|'failure'|'standby'
export type SensorLvl = 'ok'|'warn'|'crit'
export type Role      = 'admin'|'manager'|'technician'
export type PieceCategorie = 'mécanique'|'électrique'|'hydraulique'|'pneumatique'|'consommable'|'autre'

export type EquipementDocumentType = 'manuel'|'plan'|'schema'|'certificat'|'autre'
export interface EquipementDocument { nom?:string; type?:EquipementDocumentType; url?:string }
export interface EquipementPlanPreventif { frequenceJours?:number; derniereMaintenance?:string; prochaineMaintenance?:string; compliancePct?:number }
export interface Equipement   { idEquipement:string; nom:string; type:string; localisation:string; site?:string; batiment?:string; ligne?:string; etat:EqStatus; dateInstallation:string; dateMiseEnService?:string; fournisseur?:string; marque?:string; modele?:string; numeroSerie?:string; coutAcquisition?:number; valeurNette?:number; mtbf:number; mttr:number; disponibilite:number; nbPannes?:number; tempsArretTotal?:number; planPreventif?:EquipementPlanPreventif; qrCode?:string; rfidTag?:string; documents?:EquipementDocument[]; actif?:boolean }
export interface Technicien   { idTechnicien:string; nom:string; specialite:string; disponibilite:boolean; initiales:string; charge:number; color:string }
export interface PieceDetachee{ idPiece:string; nomPiece:string; reference:string; description?:string; categorie:PieceCategorie; fournisseur?:string; quantiteStock:number; seuilAlerte:number; seuilCritique:number; stockMaximum?:number; emplacement?:string; prixUnitaire:number; prixTotal:number; unite:string; equipementsCompatibles?:string[]; actif?:boolean }
export interface OrdreTravail { idOT:string; typeOT:OTType; dateCreation:string; datePlanifiee:string; statut:OTStatus; priorite:Priority; equipementId:string; equipementNom:string; technicienId?:string; technicienNom?:string; description:string; tempsEstime:number; tempsReel?:number; causePanne?:string; piecesCons?:string[]; dateCloture?:string; declencheurIA?:string }
export interface CapteurIoT   { idCapteur:string; typeCapteur:string; equipementId:string; equipementNom:string; valeur:number; unite:string; seuilAlerte:number; seuilCritical:number; niveau:SensorLvl; majIlYA:string }
export interface AlerteIA     { id:string; niveau:1|2|3; equipementId:string; equipementNom:string; description:string; dateDetection:string; scoreConfiance:number; modele:string; statut:'active'|'treated'|'ignored'|'escalated'; delaiPrevu:string }

// Configurations visuelles et mappages de libellés partagés dans toute l'application
export const OT_TYPE_LABEL: Record<OTType,   string> = { corrective:'Corrective', preventive:'Préventive', predictive:'Prédictive', regulatory:'Réglementaire' }
export const OT_TYPE_CLS:   Record<OTType,   string> = { corrective:'badge-danger', preventive:'badge-info', predictive:'badge-warning', regulatory:'badge-muted' }
export const PRIO_LABEL:     Record<Priority, string> = { critical:'Critique', high:'Élevée', normal:'Normale', low:'Faible' }
export const STAT_LABEL:     Record<OTStatus, string> = { open:'Ouvert', in_progress:'En cours', closed:'Clôturé', escalated:'Escaladé', planned:'Planifié' }
export const STAT_CLS:       Record<OTStatus, string> = { open:'badge-danger', in_progress:'badge-warning', closed:'badge-success', escalated:'badge-danger', planned:'badge-info' }
export const EQ_STAT_LABEL:  Record<EqStatus, string> = { operational:'Opérationnel', maintenance:'En maintenance', failure:'En panne', standby:'Veille' }
export const EQ_STAT_CLS:    Record<EqStatus, string> = { operational:'badge-success', maintenance:'badge-warning', failure:'badge-danger', standby:'badge-muted' }
export const EQ_DOT_CLS:     Record<EqStatus, string> = { operational:'dot-ok', maintenance:'dot-warn', failure:'dot-crit', standby:'dot-off' }

// Fonction utilitaire de formatage de temps
export function fmtTime(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60), m = min % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}
