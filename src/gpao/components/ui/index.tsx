import { clsx } from 'clsx';

// ── KPI Card ────────────────────────────────────────────────────────────────
interface KpiCardProps {
  title: string; value: string | number; unit?: string;
  trend?: number; icon?: React.ReactNode; color?: string; subtitle?: string;
}
export function KpiCard({ title, value, unit, trend, icon, color = '#c8202f', subtitle }: KpiCardProps) {
  return (
    <div className="card animate-fade border-t-2 border-t-[#c8202f] p-5 transition-colors hover:shadow-[0_0_20px_#c8202f10]">
      <div className="mb-3 flex items-start justify-between">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-gray-500">{title}</p>
        {icon && (
          <div className="flex h-[38px] w-[38px] items-center justify-center rounded-xl bg-[#c8202f]/10 text-[#c8202f] shadow-sm">
            {icon}
          </div>
        )}
      </div>
      <div className="flex items-end gap-1">
        <span className="text-[30px] font-extrabold leading-none tracking-tight text-gray-900 dark:text-white">{value}</span>
        {unit && <span className="mb-0.5 text-sm text-gray-500">{unit}</span>}
      </div>
      {subtitle && <p className="mt-1 text-xs font-medium text-gray-500">{subtitle}</p>}
      {trend !== undefined && (
        <p className={`text-xs mt-2 font-medium ${trend >= 0 ? 'text-green-600' : 'text-red-500'}`}>
          {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}% vs mois dernier
        </p>
      )}
    </div>
  );
}

// ── Status Badge ─────────────────────────────────────────────────────────────
const STATUS_STYLES: Record<string, string> = {
  'En cours':    'bg-blue-100 text-blue-700',
  'Planifié':    'bg-purple-100 text-purple-700',
  'Terminé':     'bg-green-100 text-green-700',
  'Clôturé':     'bg-gray-100 text-gray-600',
  'En attente':  'bg-yellow-100 text-yellow-700',
  'Critique':    'bg-red-100 text-red-700',
  'Élevée':      'bg-amber-100 text-amber-700',
  'Moyenne':     'bg-blue-100 text-blue-700',
  'Conforme':    'bg-green-100 text-green-700',
  'Non-conforme':'bg-red-100 text-red-700',
  'En service':  'bg-green-100 text-green-700',
  'En panne':    'bg-red-100 text-red-700',
  'En maintenance':'bg-amber-100 text-amber-700',
  'Arrêt':       'bg-gray-100 text-gray-600',
  'Ouverte':     'bg-red-100 text-red-700',
  'MP':          'bg-blue-100 text-blue-700',
  'WIP':         'bg-amber-100 text-amber-700',
  'PF':          'bg-green-100 text-green-700',
  'Urgent':      'bg-red-100 text-red-700',
  'Actif':       'bg-green-100 text-green-700',
  'Repos':       'bg-gray-100 text-gray-600',
  'Formation':   'bg-blue-100 text-blue-700',
  'En revue':    'bg-indigo-100 text-indigo-700',
  'Acceptée':    'bg-green-100 text-green-700',
  'Refusée':     'bg-red-100 text-red-700',
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={clsx('px-2 py-0.5 rounded text-xs font-semibold', STATUS_STYLES[status] || 'bg-gray-100 text-gray-600')}>
      {status}
    </span>
  );
}

// ── Progress Bar ──────────────────────────────────────────────────────────────
export function ProgressBar({ value, max = 100, color = '#3b82f6', showLabel = true }: {
  value: number; max?: number; color?: string; showLabel?: boolean;
}) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 rounded-full bg-gray-200 dark:bg-white/5">
        <div className="h-2 rounded-full bg-[#c8202f] transition-all" style={{width: `${pct}%`}}/>
      </div>
      {showLabel && <span className="w-8 text-right text-xs font-medium text-gray-500">{Math.round(pct)}%</span>}
    </div>
  );
}

// ── Table ──────────────────────────────────────────────────────────────────────
interface Column<T> { key: keyof T | string; label: string; render?: (row: T) => React.ReactNode; }
export function DataTable<T extends Record<string, any>>({ columns, data, emptyMsg = 'Aucune donnée' }: {
  columns: Column<T>[]; data: T[]; emptyMsg?: string;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map(c => <th key={String(c.key)}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {data.length === 0
            ? <tr><td colSpan={columns.length} className="text-center py-8 text-gray-400">{emptyMsg}</td></tr>
            : data.map((row, i) => (
              <tr key={i} className="animate-fade" style={{animationDelay: `${i * 40}ms`}}>
                {columns.map(c => (
                  <td key={String(c.key)}>
                    {c.render ? c.render(row) : String(row[c.key as keyof T] ?? '')}
                  </td>
                ))}
              </tr>
            ))
          }
        </tbody>
      </table>
    </div>
  );
}

// ── Section Header ─────────────────────────────────────────────────────────────
export function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="text-sm font-bold tracking-tight text-gray-900 dark:text-white">{title}</h2>
      {action}
    </div>
  );
}

// ── Button ─────────────────────────────────────────────────────────────────────
export function Btn({ children, variant = 'primary', onClick, className = '', small = false }: {
  children: React.ReactNode; variant?: 'primary'|'secondary'|'danger';
  onClick?: () => void; className?: string; small?: boolean;
}) {
  const base = 'inline-flex items-center gap-1.5 font-mono font-semibold rounded-xl transition-all';
  const size = small ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm';
  const vars = {
    primary:   'bg-[#c8202f] text-white hover:bg-[#a91b28] shadow-[0_2px_10px_rgba(200,32,47,.22)]',
    secondary: 'bg-white text-gray-600 border border-gray-200 hover:bg-[#c8202f]/5 hover:text-[#c8202f] dark:bg-black/20 dark:text-gray-300 dark:border-white/10',
    danger:    'bg-[#EF4444] text-white hover:bg-red-600',
  };
  return (
    <button type="button" className={clsx(base, size, vars[variant], className)} onClick={onClick}>
      {children}
    </button>
  );
}

// ── TRS Gauge ──────────────────────────────────────────────────────────────────
export function TrsGauge({ value }: { value: number }) {
  const color = value >= 85 ? '#10b981' : value >= 70 ? '#f59e0b' : '#ef4444';
  return (
    <div className="flex flex-col items-center">
      <div className="relative w-20 h-20">
        <svg viewBox="0 0 80 80" className="w-20 h-20 -rotate-90">
          <circle cx="40" cy="40" r="32" fill="none" stroke="#e5e7eb" strokeWidth="8"/>
          <circle cx="40" cy="40" r="32" fill="none" stroke={color} strokeWidth="8"
            strokeDasharray={`${(value / 100) * 201} 201`} strokeLinecap="round"/>
        </svg>
        <div className="absolute inset-0 flex items-center justify-center flex-col">
          <span className="text-base font-bold" style={{color}}>{value}%</span>
        </div>
      </div>
      <p className="text-xs text-gray-500 mt-1">TRS</p>
    </div>
  );
}
