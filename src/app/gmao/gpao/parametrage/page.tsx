'use client';
import { useEffect, useState } from 'react';
import AppLayout from '@/gpao/components/layout/AppLayout';
import Header from '@/gpao/components/layout/Header';
import { SectionHeader } from '@/gpao/components/ui';
import { CheckCircle, SlidersHorizontal } from 'lucide-react';
import { DEFAULT_SKU_SETTINGS, saveSkuSettings, SkuConfig, SkuKey, getSkuSettings } from '@/gpao/lib/sku';

const SKU_PREFIX_OPTIONS: Record<SkuKey, string[]> = {
  BOM: ['BOM-', 'BOM'],
  GAM: ['G-', 'GAM-'],
  OP: ['OP-', 'OP'],
  OF: ['OF-', 'OF'],
  LIGNE: ['L', 'L-'],
  ASM: ['ASM-', 'ASM'],
  CC: ['CC', 'CC-'],
  MACHINE: ['M', 'M-'],
  STOCK: ['S', 'STK-', 'STOCK-'],
  REQ: ['REQ-', 'REQ'],
};

const DEFAULT_NOTIFICATIONS = {
  stock: true,
  panne: true,
  retard: true,
  qualite: true,
  trs: false,
  rapport: true,
};

export default function ParametragePage() {
  const [saved, setSaved] = useState('Sauvegarde automatique active');
  const [loaded, setLoaded] = useState(false);
  const [skuSettings, setSkuSettings] = useState<Record<SkuKey, SkuConfig>>(DEFAULT_SKU_SETTINGS);
  const [selectedSku, setSelectedSku] = useState<SkuKey>('BOM');
  const [production, setProduction] = useState({
    entreprise: 'Industrie Tunisia SA',
    devise: 'TND',
    sauvegarde: 'Toutes les 4h',
    maintenance: '02:00 - 04:00',
    planning: 'EDD',
    retention: '30 jours',
  });
  const [notifications, setNotifications] = useState(DEFAULT_NOTIFICATIONS);

  useEffect(() => {
    const storedProduction = localStorage.getItem('gpao_production_settings');
    if (storedProduction) setProduction(JSON.parse(storedProduction));
    const storedNotifications = localStorage.getItem('gpao_notification_settings');
    if (storedNotifications) setNotifications(JSON.parse(storedNotifications));
    setSkuSettings(getSkuSettings());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem('gpao_production_settings', JSON.stringify(production));
    localStorage.setItem('gpao_notification_settings', JSON.stringify(notifications));
    saveSkuSettings(skuSettings);
    setSaved('Reglages sauvegardes automatiquement.');
    const timer = window.setTimeout(() => setSaved('Sauvegarde automatique active'), 2200);
    return () => window.clearTimeout(timer);
  }, [loaded, notifications, production, skuSettings]);

  function toggleNotification(key: keyof typeof DEFAULT_NOTIFICATIONS) {
    setNotifications((current) => ({ ...current, [key]: !current[key] }));
  }

  function updateSku(key: SkuKey, patch: Partial<SkuConfig>) {
    setSkuSettings((current) => ({
      ...current,
      [key]: { ...current[key], ...patch },
    }));
  }

  return (
    <AppLayout>
      <Header title="Parametrage Systeme" subtitle="Configuration globale"/>
      <div className="space-y-6 p-6">
        <div className="card flex flex-wrap items-center gap-4 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1557FF] text-white">
            <SlidersHorizontal size={20}/>
          </div>
          <div>
            <p className="text-sm font-bold text-[#0F172A]">Reglages actifs</p>
            <p className="text-xs text-[#94A3B8]">{saved}</p>
          </div>
          <div className="ml-auto flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-xs font-bold text-green-700">
            <CheckCircle size={14}/>
            Auto
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="card p-4">
            <SectionHeader title="Production et maintenance"/>
            <div className="grid grid-cols-2 gap-3">
              {[
                ['entreprise', 'Entreprise'],
                ['devise', 'Devise'],
                ['sauvegarde', 'Frequence sauvegarde'],
                ['maintenance', 'Fenetre maintenance'],
                ['planning', 'Algorithme planning'],
                ['retention', 'Retention donnees'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="mb-1 block text-xs text-gray-500">{label}</label>
                  <input value={production[key as keyof typeof production]} onChange={(e) => setProduction({ ...production, [key]: e.target.value })}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"/>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-4">
            <SectionHeader title="Notifications"/>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['stock', 'Stock sous seuil'],
                ['panne', 'Panne machine critique'],
                ['retard', 'Retard OF'],
                ['qualite', 'Non-conformite'],
                ['trs', 'TRS sous seuil'],
                ['rapport', 'Rapport hebdomadaire'],
              ].map(([key, label]) => (
                <button key={key} onClick={() => toggleNotification(key as keyof typeof DEFAULT_NOTIFICATIONS)}
                  className="flex items-center justify-between rounded-lg bg-gray-50 p-3 text-left">
                  <span className="text-xs font-medium text-gray-700">{label}</span>
                  <span className={`relative h-5 w-10 rounded-full ${notifications[key as keyof typeof DEFAULT_NOTIFICATIONS] ? 'bg-blue-500' : 'bg-gray-300'}`}>
                    <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white ${notifications[key as keyof typeof DEFAULT_NOTIFICATIONS] ? 'right-0.5' : 'left-0.5'}`}/>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="card p-4 lg:col-span-3">
            <SectionHeader title="Reglage codes / SKU"/>
            <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
              <div className="rounded-lg border border-[#E2E6F0] bg-gray-50 p-4">
                <label className="mb-1 block text-xs font-semibold text-gray-500">Choisir le type</label>
                <select value={selectedSku} onChange={(event) => setSelectedSku(event.target.value as SkuKey)}
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-[#0F172A] outline-none focus:border-blue-400">
                  {(Object.keys(skuSettings) as SkuKey[]).map((key) => (
                    <option key={key} value={key}>{skuSettings[key].label}</option>
                  ))}
                </select>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-500">Prefixe</label>
                    <select value={skuSettings[selectedSku].prefix} onChange={(event) => updateSku(selectedSku, { prefix: event.target.value })}
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-blue-400">
                      {Array.from(new Set([...SKU_PREFIX_OPTIONS[selectedSku], skuSettings[selectedSku].prefix])).map((prefix) => (
                        <option key={prefix} value={prefix}>{prefix}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-500">Zeros</label>
                    <input type="number" min={1} max={15} value={skuSettings[selectedSku].digits} onChange={(event) => updateSku(selectedSku, { digits: Number(event.target.value) })}
                      className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-bold outline-none focus:border-blue-400"/>
                  </div>
                </div>

                <div className="mt-4 rounded-lg bg-blue-50 px-3 py-2">
                  <p className="text-xs font-semibold text-blue-500">Exemple</p>
                  <p className="font-mono text-lg font-bold text-blue-700">
                    {skuSettings[selectedSku].prefix}{String(100).padStart(Math.max(1, Number(skuSettings[selectedSku].digits) || 1), '0')}
                  </p>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-blue-100">
                <table className="data-table">
                  <thead>
                    <tr><th>Type</th><th>Prefixe</th><th>Zeros</th><th>Exemple</th></tr>
                  </thead>
                  <tbody>
                    {(Object.keys(skuSettings) as SkuKey[]).map((key) => {
                      const config = skuSettings[key];
                      const example = `${config.prefix}${String(100).padStart(Math.max(1, Number(config.digits) || 1), '0')}`;
                      return (
                        <tr key={key} className={selectedSku === key ? 'bg-blue-50' : ''}>
                          <td><button type="button" onClick={() => setSelectedSku(key)} className="text-left text-sm font-bold text-[#0F172A]">{config.label}</button></td>
                          <td><span className="font-mono text-xs font-bold text-blue-700">{config.prefix}</span></td>
                          <td>{config.digits}</td>
                          <td><span className="font-mono text-xs font-bold text-gray-700">{example}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
