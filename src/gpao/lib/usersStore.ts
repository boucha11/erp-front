import { USERS } from '@/gpao/lib/data';
import type { User, UserRole } from '@/gpao/types';

export interface AppUser extends User {
  password: string;
  active: boolean;
  lastLogin?: string;
  createdAt?: string;
  passwordRevealed?: boolean;
}

const STORAGE_KEY = 'gpao_users_accounts';
const ACCOUNT_VALIDITY_DAYS = 3;

export const APP_ROLES = ['responsable_production', 'planificateur', 'operateur_atelier', 'responsable_qualite', 'administrateur_erp'] as const;

const DEFAULT_PASSWORDS: Partial<Record<UserRole, string>> = {
  responsable_production: 'Prod@2025!',
  planificateur: 'Plan@2025!',
  operateur_atelier: 'Operateur@2025!',
  responsable_qualite: 'Qualite@2025!',
  administrateur_erp: 'Admin@2025!',
};

export const ROLE_HOME: Partial<Record<UserRole, string>> = {
  responsable_production: '/gmao/gpao/nomenclatures',
  planificateur: '/gmao/gpao/planning',
  operateur_atelier: '/gmao/gpao/ordres-fabrication',
  responsable_qualite: '/gmao/gpao/qualite',
  administrateur_erp: '/gmao/gpao/nomenclatures',
};

export const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'responsable_production', label: 'Responsable Production' },
  { value: 'planificateur', label: 'Planificateur' },
  { value: 'operateur_atelier', label: 'Operateur Atelier' },
  { value: 'responsable_qualite', label: 'Responsable Qualite' },
  { value: 'administrateur_erp', label: 'Administrateur ERP' },
];

function isAllowedRole(role: UserRole) {
  return APP_ROLES.includes(role as typeof APP_ROLES[number]);
}

export function generatePassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const code = Array.from({ length: 8 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
  return `GPAO@${code}`;
}

function expiresInactive(user: AppUser) {
  if (user.lastLogin || !user.createdAt) return false;
  const created = new Date(user.createdAt).getTime();
  const limit = ACCOUNT_VALIDITY_DAYS * 24 * 60 * 60 * 1000;
  return Number.isFinite(created) && Date.now() - created > limit;
}

function normalizeUsers(users: AppUser[]) {
  const normalized = users
    .filter((user) => isAllowedRole(user.role))
    .map((user) => ({
      ...user,
      active: expiresInactive(user) ? false : user.active !== false,
      createdAt: user.createdAt || new Date().toISOString(),
      passwordRevealed: user.passwordRevealed ?? true,
    }));
  const byRole = new Set(normalized.map((user) => user.role));
  const missingDefaultUsers = defaultUsers().filter((user) => !byRole.has(user.role));
  return [...normalized, ...missingDefaultUsers];
}

export function defaultUsers(): AppUser[] {
  return USERS.filter((user) => isAllowedRole(user.role)).map((user) => ({
    ...user,
    password: DEFAULT_PASSWORDS[user.role] || generatePassword(),
    active: true,
    createdAt: new Date().toISOString(),
    passwordRevealed: true,
    lastLogin: '16/04/2024 08:30',
  }));
}

export function getStoredUsers(): AppUser[] {
  if (typeof window === 'undefined') return defaultUsers();
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    const users = defaultUsers();
    saveStoredUsers(users);
    return users;
  }
  try {
    const users = normalizeUsers(JSON.parse(stored) as AppUser[]);
    saveStoredUsers(users);
    return users;
  } catch {
    const users = defaultUsers();
    saveStoredUsers(users);
    return users;
  }
}

export function saveStoredUsers(users: AppUser[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
}

export function authenticateLocalUser(email: string, password: string) {
  const users = getStoredUsers();
  const user = users.find((item) => item.email.toLowerCase() === email.toLowerCase() && item.password === password);
  if (!user) return null;
  if (!user.active || expiresInactive(user)) throw new Error('Compte non actif. Contactez le responsable production.');
  const lastLogin = new Date().toLocaleString('fr-FR');
  saveStoredUsers(users.map((item) => item.id === user.id ? { ...item, lastLogin } : item));
  return { ...user, lastLogin };
}
