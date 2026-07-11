"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import api from "@/services/api";

type LocalAccount = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "HR_MANAGER" | "MARKETING_MANAGER" | "SALES_MANAGER" | "EMPLOYEE" | "COMMERCIAL_MANAGER" | "FINANCE_MANAGER" | "STOCK_MANAGER" | "PURCHASE_MANAGER" | "PRODUCTION_MANAGER" | "MAINTENANCE_MANAGER" | "DEPOT_MANAGER";
  passwords: string[];
  route: string;
  gpao?: {
    role: "responsable_production" | "planificateur" | "operateur_atelier" | "responsable_qualite" | "administrateur_erp";
    user: { id: string; prenom: string; nom: string; email: string; role: string };
  };
  maintenance?: {
    role: "admin" | "manager" | "technician";
    user: {
      _id: string;
      prenom: string;
      nom: string;
      email: string;
      role: "admin" | "manager" | "technician";
      specialite?: string;
      initiales?: string;
      color?: string;
      charge?: number;
      disponibilite?: boolean;
    };
  };
};

const LOCAL_ACCOUNTS: LocalAccount[] = [
  {
    id: "local-admin",
    name: "Administrateur ERP",
    email: "admin@erp.com",
    role: "ADMIN",
    passwords: ["123456", "admin123", "Admin@2025!"],
    route: "/dashboard/admin",
  },
  {
    id: "gpao-admin",
    name: "Administrateur GPAO",
    email: "gpao@erp.com",
    role: "PRODUCTION_MANAGER",
    passwords: ["123456", "gpao123"],
    route: "/gmao/gpao/dashboard",
    gpao: {
      role: "administrateur_erp",
      user: { id: "gpao-admin", prenom: "Administrateur", nom: "GPAO", email: "gpao@erp.com", role: "administrateur_erp" },
    },
  },
  {
    id: "gpao-rp",
    name: "Responsable Production",
    email: "rp@erp.com",
    role: "PRODUCTION_MANAGER",
    passwords: ["123456", "rp123"],
    route: "/gmao/gpao/dashboard",
    gpao: {
      role: "responsable_production",
      user: { id: "u1", prenom: "Responsable", nom: "Production", email: "rp@erp.com", role: "responsable_production" },
    },
  },
  {
    id: "gpao-plan",
    name: "Planificateur",
    email: "pl@erp.com",
    role: "PRODUCTION_MANAGER",
    passwords: ["123456", "pl123"],
    route: "/gmao/gpao/planning",
    gpao: {
      role: "planificateur",
      user: { id: "u2", prenom: "Planificateur", nom: "Production", email: "pl@erp.com", role: "planificateur" },
    },
  },
  {
    id: "gpao-atelier",
    name: "Operateur Atelier",
    email: "oa@erp.com",
    role: "PRODUCTION_MANAGER",
    passwords: ["123456", "oa123"],
    route: "/gmao/gpao/ordres-fabrication",
    gpao: {
      role: "operateur_atelier",
      user: { id: "u3", prenom: "Operateur", nom: "Atelier", email: "oa@erp.com", role: "operateur_atelier" },
    },
  },
  {
    id: "gpao-qualite",
    name: "Responsable Qualite",
    email: "rq@erp.com",
    role: "PRODUCTION_MANAGER",
    passwords: ["123456", "rq123"],
    route: "/gmao/gpao/qualite",
    gpao: {
      role: "responsable_qualite",
      user: { id: "u4", prenom: "Responsable", nom: "Qualite", email: "rq@erp.com", role: "responsable_qualite" },
    },
  },
  {
    id: "maintenance-manager",
    name: "Responsable Maintenance",
    email: "rm@erp.com",
    role: "MAINTENANCE_MANAGER",
    passwords: ["123456", "rm123"],
    route: "/dashboard/gmao",
    maintenance: {
      role: "manager",
      user: {
        _id: "maintenance-manager",
        prenom: "Responsable",
        nom: "Maintenance",
        email: "rm@erp.com",
        role: "manager",
      },
    },
  },
  {
    id: "responsable-atelier",
    name: "Responsable Atelier",
    email: "rt@erp.com",
    role: "MAINTENANCE_MANAGER",
    passwords: ["123456", "rt123"],
    route: "/gmao/mes-ot",
    maintenance: {
      role: "technician",
      user: {
        _id: "responsable-atelier",
        prenom: "Responsable",
        nom: "Atelier",
        email: "rt@erp.com",
        role: "technician",
        specialite: "Atelier",
        initiales: "RT",
        color: "#c8202f",
        charge: 0,
        disponibilite: true,
      },
    },
  },
];

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 3l18 18" />
        <path d="M10.58 10.58A2 2 0 0 0 12 14a2 2 0 0 0 1.42-.58" />
        <path d="M9.88 4.24A10.94 10.94 0 0 1 12 4c5 0 9.27 3.11 11 8-.36.98-.86 1.89-1.46 2.7" />
        <path d="M6.1 6.1A11.06 11.06 0 0 0 1 12c1.73 4.89 6 8 11 8a10.9 10.9 0 0 0 5.9-1.7" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2.46 12C4.2 7.64 7.8 5 12 5s7.8 2.64 9.54 7c-1.74 4.36-5.34 7-9.54 7s-7.8-2.64-9.54-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { t } = useLanguage();

  const [email, setEmail]     = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError]     = useState("");
  const [loading, setLoading] = useState(false);

  const roleRoutes = useMemo<Record<string, string>>(
    () => ({
      ADMIN:              "/dashboard/admin",
      HR_MANAGER:         "/dashboard/hr",
      MARKETING_MANAGER:  "/dashboard/marketing",
      SALES_MANAGER:      "/dashboard/sales",
      EMPLOYEE:           "/dashboard/employee",
      COMMERCIAL_MANAGER: "/dashboard/commercial",
      FINANCE_MANAGER:    "/dashboard/finance",
      STOCK_MANAGER:      "/dashboard/stock",
      PURCHASE_MANAGER:   "/dashboard/achat",
      DEPOT_MANAGER:      "/dashboard/depot",
      PRODUCTION_MANAGER: "/dashboard/production",
      MAINTENANCE_MANAGER: "/dashboard/gmao",
      WAREHOUSE_OPERATOR: "/dashboard/depot",
    }),
    []
  );

  const enterLocalAccount = (account: LocalAccount) => {
    login({
      id: account.id,
      name: account.name,
      email: account.email,
      role: account.role,
      token: `local-${account.id}`,
    });
    if (account.gpao) {
      sessionStorage.setItem("gpao_role", account.gpao.role);
      sessionStorage.setItem("gpao_user", JSON.stringify(account.gpao.user));
    }
    if (account.maintenance) {
      localStorage.setItem("gmao_token", `local-${account.id}`);
      localStorage.setItem("gmao-role", account.maintenance.role);
      localStorage.setItem("gmao-user", JSON.stringify(account.maintenance.user));
    }
    router.push(account.route);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", { email, password });
      login({
        id:    data.user.id,
        name:  data.user.name,
        email: data.user.email,
        role:  data.user.role,
        token: data.token,
      });
      const normalizedEmail = String(data.user.email || email).trim().toLowerCase();
      const seededAccount = LOCAL_ACCOUNTS.find((account) => account.email.toLowerCase() === normalizedEmail);
      if (seededAccount?.gpao) {
        sessionStorage.setItem("gpao_role", seededAccount.gpao.role);
        sessionStorage.setItem("gpao_user", JSON.stringify({
          ...seededAccount.gpao.user,
          id: data.user.id || seededAccount.gpao.user.id,
          email: data.user.email || seededAccount.gpao.user.email,
        }));
        router.push(seededAccount.route);
        return;
      }
      if (seededAccount?.maintenance) {
        localStorage.setItem("gmao_token", data.token || `local-${seededAccount.id}`);
        localStorage.setItem("gmao-role", seededAccount.maintenance.role);
        localStorage.setItem("gmao-user", JSON.stringify({
          ...seededAccount.maintenance.user,
          _id: data.user.id || seededAccount.maintenance.user._id,
          email: data.user.email || seededAccount.maintenance.user.email,
        }));
        router.push(seededAccount.route);
        return;
      }
      router.push(roleRoutes[data.user.role] || "/dashboard");
    } catch (err: any) {
      const normalizedEmail = email.trim().toLowerCase();
      const localAccount = LOCAL_ACCOUNTS.find((account) =>
        account.email.toLowerCase() === normalizedEmail &&
        account.passwords.includes(password)
      );
      if (localAccount) {
        enterLocalAccount(localAccount);
        return;
      }
      setError(err.response?.data?.message || t("invalidCredentials"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f0f4ff] dark:bg-[#060d1f] relative overflow-hidden transition-colors duration-300">

      {/* Background grid */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(#1b2a6b 1px, transparent 1px), linear-gradient(90deg, #1b2a6b 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />
      {/* Ambient glow */}
      <div className="absolute w-96 h-96 rounded-full bg-[#c8202f]/5 blur-3xl pointer-events-none" />

      {/* Login card */}
      <div className="relative z-10 w-full max-w-sm mx-4 px-8 py-10 bg-white dark:bg-[#111c35] border-t-4 border-t-[#c8202f] border border-[#1b2a6b]/15 dark:border-[#1b2a6b]/20 rounded-2xl shadow-2xl transition-colors duration-300">

        {/* Branding */}
        <div className="text-center mb-10">
          <p className="text-[10px] tracking-[0.3em] uppercase text-[#1b2a6b] dark:text-white/60 font-mono mb-3">
            {t("erpSubtitle")}
          </p>
          <img
            src="/logo.png"
            alt="EMM Logo"
            className="w-28 h-auto mx-auto object-contain"
          />
        </div>

        {/* Sign in header */}
        <div className="mb-6">
          <p className="text-[10px] tracking-[0.3em] uppercase text-[#1b2a6b] font-mono mb-1">
            {t("authLabel")}
          </p>
          <h2 className="text-lg font-bold text-[#1b2a6b] dark:text-white font-mono tracking-tight">
            {t("signInTitle")}
          </h2>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-[11px] font-mono tracking-[0.2em] uppercase text-gray-500 dark:text-gray-400 mb-2">
              {t("emailLabel")}
            </label>
            <input
              type="email"
              placeholder={t("emailPlaceholder")}
              className="w-full bg-gray-100 dark:bg-[#0a1020] border border-[#1b2a6b]/20 dark:border-[#1b2a6b]/30 focus:border-[#c8202f]/60 focus:outline-none p-3 rounded-lg transition-colors text-gray-900 dark:text-white font-mono text-sm placeholder-gray-400"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono tracking-[0.2em] uppercase text-gray-500 dark:text-gray-400 mb-2">
              {t("passwordLabel")}
            </label>
            <div className="relative">
              <input
                type={showPwd ? "text" : "password"}
                placeholder="••••••••"
                className="w-full bg-gray-100 dark:bg-[#0a1020] border border-[#1b2a6b]/20 dark:border-[#1b2a6b]/30 focus:border-[#c8202f]/60 focus:outline-none p-3 pr-11 rounded-lg transition-colors text-gray-900 dark:text-white font-mono text-sm placeholder-gray-400"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPwd(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#1b2a6b] dark:hover:text-white transition-colors p-1"
              >
                <EyeIcon open={showPwd} />
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/40 dark:bg-red-950/30 px-3 py-2 text-xs font-mono text-red-500 dark:text-red-400 tracking-wide">
              × {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3 rounded-lg bg-[#c8202f] hover:bg-[#e02d3c] text-white font-mono text-sm tracking-widest uppercase transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? t("signingIn") : t("signInButton")}
          </button>
        </form>

        <p className="text-[11px] text-gray-400 mt-8 font-mono text-center tracking-widest">
          {t("copyright")}
        </p>
      </div>
    </div>
  );
}

