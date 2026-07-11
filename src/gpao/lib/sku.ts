export type SkuKey = 'BOM' | 'GAM' | 'OP' | 'OF' | 'LIGNE' | 'ASM' | 'CC' | 'MACHINE' | 'STOCK' | 'REQ';

export type SkuConfig = {
  label: string;
  prefix: string;
  digits: number;
};

export const SKU_STORAGE_KEY = 'gpao_sku_settings';

export const DEFAULT_SKU_SETTINGS: Record<SkuKey, SkuConfig> = {
  BOM: { label: 'BOM', prefix: 'BOM-', digits: 3 },
  GAM: { label: 'Gamme', prefix: 'G-', digits: 3 },
  OP: { label: 'Operation', prefix: 'OP-', digits: 2 },
  OF: { label: 'Ordre fabrication', prefix: 'OF-', digits: 4 },
  LIGNE: { label: 'Ligne BOM', prefix: 'L', digits: 2 },
  ASM: { label: 'Assemblage', prefix: 'ASM-', digits: 3 },
  CC: { label: 'Centre charge', prefix: 'CC', digits: 2 },
  MACHINE: { label: 'Machine', prefix: 'M', digits: 2 },
  STOCK: { label: 'Stock', prefix: 'S', digits: 3 },
  REQ: { label: 'Requete achat', prefix: 'REQ-', digits: 3 },
};

export function getSkuSettings(): Record<SkuKey, SkuConfig> {
  if (typeof window === 'undefined') return DEFAULT_SKU_SETTINGS;
  try {
    const stored = JSON.parse(localStorage.getItem(SKU_STORAGE_KEY) || '{}') as Partial<Record<SkuKey, SkuConfig>>;
    return {
      ...DEFAULT_SKU_SETTINGS,
      ...Object.fromEntries(
        Object.entries(stored).map(([key, value]) => [
          key,
          { ...DEFAULT_SKU_SETTINGS[key as SkuKey], ...value },
        ])
      ) as Record<SkuKey, SkuConfig>,
    };
  } catch {
    return DEFAULT_SKU_SETTINGS;
  }
}

export function saveSkuSettings(settings: Record<SkuKey, SkuConfig>) {
  localStorage.setItem(SKU_STORAGE_KEY, JSON.stringify(settings));
}

export function formatSku(key: SkuKey, index: number, settings = getSkuSettings()) {
  const config = settings[key] || DEFAULT_SKU_SETTINGS[key];
  const safeDigits = Math.max(1, Math.min(15, Number(config.digits) || 1));
  return `${config.prefix}${String(Math.max(0, index)).padStart(safeDigits, '0')}`;
}

export function nextSkuFromList(key: SkuKey, existingCodes: string[], settings = getSkuSettings()) {
  const config = settings[key] || DEFAULT_SKU_SETTINGS[key];
  const max = existingCodes.reduce((value, code) => {
    const numericPart = code.replace(config.prefix, '').match(/\d+/)?.[0] || code.match(/\d+/g)?.at(-1);
    return Math.max(value, numericPart ? Number(numericPart) : 0);
  }, 0);
  return formatSku(key, max + 1, settings);
}
