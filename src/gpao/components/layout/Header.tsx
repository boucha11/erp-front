'use client';
import { useEffect, useMemo, useState } from 'react';
import { Bell, Moon, RefreshCw, ShoppingCart, Sun } from 'lucide-react';
import { STOCKS } from '@/gpao/lib/data';
import { getPurchaseRequests, getUserPurchaseAlerts, PURCHASE_REQUESTS_EVENT } from '@/gpao/lib/purchaseRequestsStore';
import type { DemandeEquipement, Stock, User, UserRole } from '@/gpao/types';

interface HeaderProps {
  title: string;
  subtitle?: string;
  searchValue?: string;
  onSearch?: (value: string) => void;
  onRefresh?: () => void;
}

const STOCKS_STORAGE_KEY = 'gpao_stocks';
const STOCKS_EVENT = 'gpao_stocks_changed';
const APP_NOTIFICATIONS_STORAGE_KEY = 'gpao_app_notifications';
const APP_NOTIFICATIONS_EVENT = 'gpao_app_notifications_changed';

type AppNotification = {
  id: string;
  title: string;
  body: string;
  href: string;
};

export default function Header({ title, subtitle, searchValue = '', onSearch, onRefresh }: HeaderProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [showAllNotifications, setShowAllNotifications] = useState(false);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [topNotification, setTopNotification] = useState<AppNotification | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [purchaseRequests, setPurchaseRequests] = useState<DemandeEquipement[]>([]);
  const [stocks, setStocks] = useState<Stock[]>(STOCKS);
  const [appNotifications, setAppNotifications] = useState<AppNotification[]>([]);
  const [theme, setTheme] = useState('light');
  const userPurchaseAlerts = useMemo(() => user?.email ? getUserPurchaseAlerts(user.email, purchaseRequests) : [], [purchaseRequests, user?.email]);
  const notifications = useMemo(() => {
    const adminPurchase = role === 'administrateur_erp'
      ? purchaseRequests
          .filter((request) => request.statut === 'En attente' || request.statut === 'En revue')
          .map((request) => ({
            id: `admin-${request.id}-${request.statut}`,
            title: `Demande achat ${request.id}`,
            body: `${request.demandeur} demande ${request.equipement}. Statut: ${request.statut}.`,
            href: `/demandes-equipement?focus=${encodeURIComponent(request.id)}`,
          }))
      : [];
    const userPurchase = role !== 'administrateur_erp'
      ? userPurchaseAlerts.map((request) => ({
          id: `user-${request.id}-${request.statut}`,
          title: `Votre demande ${request.id}`,
          body: `${request.equipement} est ${request.statut}.`,
          href: `/demandes-equipement?focus=${encodeURIComponent(request.id)}`,
        }))
      : [];
    const stockAlerts = role === 'administrateur_erp'
      ? stocks
          .filter((stock) => stock.quantite <= stock.seuilAlerte)
          .map((stock) => ({
            id: `stock-${stock.idStock}-${stock.quantite}-${stock.seuilAlerte}`,
            title: `Stock sous seuil ${stock.idStock}`,
            body: `${stock.produit}: ${stock.quantite} restant(s), seuil ${stock.seuilAlerte}.`,
            href: `/stocks?focus=${encodeURIComponent(stock.idStock)}`,
          }))
      : [];
    const stockWatch = role === 'administrateur_erp'
      ? stocks
          .filter((stock) => stock.quantite > stock.seuilAlerte && stock.quantite <= stock.seuilAlerte * 2)
          .map((stock) => ({
            id: `stock-watch-${stock.idStock}-${stock.quantite}-${stock.seuilAlerte}`,
            title: `Stock proche seuil ${stock.idStock}`,
            body: `${stock.produit}: ${stock.quantite} restant(s), seuil ${stock.seuilAlerte}.`,
            href: `/stocks?focus=${encodeURIComponent(stock.idStock)}`,
          }))
      : [];
    return [...appNotifications, ...adminPurchase, ...stockAlerts, ...stockWatch, ...userPurchase];
  }, [appNotifications, purchaseRequests, role, stocks, userPurchaseAlerts]);
  const unreadCount = useMemo(() => notifications.filter((item) => !readNotificationIds.includes(item.id)).length, [notifications, readNotificationIds]);
  const visibleNotifications = showAllNotifications ? notifications : notifications.slice(0, 4);

  useEffect(() => {
    const load = () => {
      setRole(sessionStorage.getItem('gpao_role') as UserRole | null);
      const storedUser = sessionStorage.getItem('gpao_user');
      setUser(storedUser ? JSON.parse(storedUser) as User : null);
      setPurchaseRequests(getPurchaseRequests());
      const storedStocks = localStorage.getItem(STOCKS_STORAGE_KEY);
      setStocks(storedStocks ? JSON.parse(storedStocks) as Stock[] : STOCKS);
      setAppNotifications(JSON.parse(localStorage.getItem(APP_NOTIFICATIONS_STORAGE_KEY) || '[]') as AppNotification[]);
      setReadNotificationIds(JSON.parse(localStorage.getItem('gpao_read_notifications') || '[]'));
      setTheme(localStorage.getItem('gpao_theme') || 'light');
    };
    const showLatestAppNotification = () => {
      load();
      const latest = (JSON.parse(localStorage.getItem(APP_NOTIFICATIONS_STORAGE_KEY) || '[]') as AppNotification[])[0];
      if (!latest) return;
      setTopNotification(latest);
      window.setTimeout(() => setTopNotification(null), 4500);
    };
    load();
    window.addEventListener(PURCHASE_REQUESTS_EVENT, load);
    window.addEventListener(STOCKS_EVENT, load);
    window.addEventListener(APP_NOTIFICATIONS_EVENT, showLatestAppNotification);
    window.addEventListener('storage', load);
    return () => {
      window.removeEventListener(PURCHASE_REQUESTS_EVENT, load);
      window.removeEventListener(STOCKS_EVENT, load);
      window.removeEventListener(APP_NOTIFICATIONS_EVENT, showLatestAppNotification);
      window.removeEventListener('storage', load);
    };
  }, []);

  function toggleNotifications() {
    setNotificationsOpen((value) => !value);
  }

  function markRead(id: string) {
    const next = Array.from(new Set([...readNotificationIds, id]));
    setReadNotificationIds(next);
    localStorage.setItem('gpao_read_notifications', JSON.stringify(next));
  }

  function openNotification(notification: { id: string; href: string }) {
    markRead(notification.id);
    setNotificationsOpen(false);
    window.location.assign(notification.href);
  }

  function markAllRead() {
    const next = notifications.map((item) => item.id);
    setReadNotificationIds(next);
    localStorage.setItem('gpao_read_notifications', JSON.stringify(next));
  }

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('gpao_theme', next);
    document.documentElement.dataset.theme = next;
  }

  return (
    <header className="sticky top-0 z-10 mb-6 flex min-h-[72px] items-center gap-4 rounded-2xl border border-[#1b2a6b]/15 bg-white/95 px-6 py-4 shadow-sm backdrop-blur transition-colors dark:border-[#1b2a6b]/20 dark:bg-[#0a1020]/95">
      {topNotification && (
        <div className="fixed right-6 top-20 z-50 flex w-80 items-start gap-3 rounded-xl border border-[#c8202f]/20 bg-white px-4 py-3 text-sm shadow-2xl dark:bg-[#111c35]">
          <Bell size={18} className="mt-0.5 text-[#c8202f]"/>
          <div>
            <p className="font-bold text-[#c8202f]">{topNotification.title}</p>
            <p className="text-xs text-gray-600 dark:text-gray-300">{topNotification.body}</p>
          </div>
          <button onClick={() => setTopNotification(null)} className="ml-auto rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/10 dark:hover:text-white">
            x
          </button>
        </div>
      )}
      <div className="flex-1">
        <p className="font-mono text-[10px] uppercase tracking-widest text-[#c8202f]">Gestion Production</p>
        <h1 className="mt-1 text-xl font-bold tracking-tight text-gray-900 dark:text-white">{title}</h1>
        {subtitle && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2">
        <button onClick={toggleTheme} className="flex h-9 w-9 items-center justify-center rounded-xl border border-gray-200 bg-gray-100 text-gray-500 transition-colors hover:text-[#c8202f] dark:border-white/10 dark:bg-black/20 dark:text-gray-300" title="Mode sombre">
          {theme === 'dark' ? <Sun size={16} className="text-amber-500"/> : <Moon size={16} className="text-gray-500"/>}
        </button>
        <div className="relative">
        <button onClick={toggleNotifications} className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${unreadCount > 0 ? 'border-[#c8202f]/20 bg-[#c8202f]/10 hover:bg-[#c8202f]/15' : 'border-gray-200 bg-gray-100 hover:text-[#c8202f] dark:border-white/10 dark:bg-black/20'}`}>
          <Bell size={16} className={unreadCount > 0 ? 'text-[#c8202f]' : 'text-gray-500 dark:text-gray-300'}/>
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 h-[18px] min-w-[18px] rounded-full bg-[#c8202f] px-1 text-center text-[10px] font-bold leading-[18px] text-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
        {notificationsOpen && (
          <div className="absolute right-0 mt-2 w-80 rounded-xl border border-gray-200 bg-white p-2 shadow-xl dark:border-white/10 dark:bg-[#111c35]">
            <div className="flex items-center justify-between px-2 py-1">
              <p className="text-xs font-bold text-gray-900 dark:text-white">Notifications</p>
              <button onClick={markAllRead} className="text-[11px] font-semibold text-[#c8202f] hover:underline">Tout lu</button>
            </div>
            <div className="max-h-80 space-y-1 overflow-y-auto">
              {visibleNotifications.map((notification) => {
                const isUnread = !readNotificationIds.includes(notification.id);
                return (
                  <button key={notification.id} onClick={() => openNotification(notification)} className={`w-full rounded-lg px-2 py-2 text-left text-xs hover:bg-[#c8202f]/5 ${isUnread ? 'bg-[#c8202f]/10 text-[#c8202f]' : 'text-gray-600 dark:text-gray-300'}`}>
                    <span className="mb-1 flex items-center justify-between gap-2 font-bold">
                      <span className="flex items-center gap-1"><ShoppingCart size={13}/>{notification.title}</span>
                      <span className="rounded-md bg-white px-2 py-1 text-[10px] font-bold text-[#c8202f] shadow-sm dark:bg-black/20">Voir</span>
                    </span>
                    <span>{notification.body}</span>
                  </button>
                );
              })}
              {notifications.length === 0 && <div className="px-2 py-4 text-center text-xs text-gray-400">Aucune notification.</div>}
            </div>
            {notifications.length > 4 && (
              <button onClick={() => setShowAllNotifications((value) => !value)} className="mt-2 w-full rounded-lg border border-[#c8202f]/20 px-2 py-2 text-xs font-semibold text-[#c8202f] hover:bg-[#c8202f]/5">
                {showAllNotifications ? 'Reduire' : `Voir tout (${notifications.length})`}
              </button>
            )}
          </div>
        )}
        </div>
        <button onClick={onRefresh || (() => window.location.reload())} className="flex h-9 w-9 items-center justify-center rounded-xl border border-gray-200 bg-gray-100 transition-colors hover:text-[#c8202f] dark:border-white/10 dark:bg-black/20">
          <RefreshCw size={15} className="text-gray-500 dark:text-gray-300"/>
        </button>
      </div>
    </header>
  );
}
