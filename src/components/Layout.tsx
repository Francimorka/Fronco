import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  TrendingUp,
  DollarSign,
  ArrowLeftRight,
  PieChart,
  FileText,
  LogOut,
  RefreshCw,
  Menu,
  ChevronRight,
  Upload,
  Sun,
  Moon,
  X,
} from 'lucide-react';
import { CsvImportModal } from './CsvImportModal';
import { useAuthStore } from '../store/authStore';
import { usePortfolioStore } from '../store/portfolioStore';
import { Button } from './ui/Button';

const NAV_ITEMS = [
  { path: '/dashboard', label: 'Přehled', icon: LayoutDashboard },
  { path: '/performance', label: 'Výkonnost', icon: TrendingUp },
  { path: '/dividends', label: 'Dividendy', icon: DollarSign },
  { path: '/trades', label: 'Obchody', icon: ArrowLeftRight },
  { path: '/allocation', label: 'Alokace', icon: PieChart },
  { path: '/tax', label: 'Daňový výkaz', icon: FileText },
];

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { user, logout, updateSettings } = useAuthStore();
  const { fetchAllPrices, lastPriceUpdate } = usePortfolioStore();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  const darkMode = user?.settings?.darkMode ?? false;

  // Apply dark class to html element
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Close settings on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchAllPrices();
    setRefreshing(false);
  };

  const toggleDarkMode = () => {
    updateSettings({ darkMode: !darkMode });
  };

  const lastUpdate = lastPriceUpdate
    ? new Date(lastPriceUpdate).toLocaleTimeString('cs-CZ', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-slate-700">
        <img src="/logo.svg" alt="Fronco" className="w-8 h-8 flex-shrink-0" />
        <span className="text-white font-extrabold text-lg tracking-tight">FRONCO</span>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? 'sidebar-link-active' : 'sidebar-link-inactive'}`
            }
          >
            <Icon size={18} />
            <span>{label}</span>
            <ChevronRight size={14} className="ml-auto opacity-40" />
          </NavLink>
        ))}
      </nav>

      {/* CSV Import button */}
      <div className="px-3 pb-3">
        <button
          onClick={() => setCsvOpen(true)}
          className="w-full flex items-center gap-2 px-3 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Upload size={15} />
          Importovat CSV
        </button>
      </div>

      {/* User section with settings popup */}
      <div className="p-3 border-t border-slate-700 relative" ref={settingsRef}>
        {/* Settings popup */}
        {settingsOpen && (
          <div className="absolute bottom-full left-3 right-3 mb-2 bg-slate-700 rounded-xl shadow-xl border border-slate-600 overflow-hidden z-50">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-600">
              <span className="text-white text-sm font-semibold">Nastavení</span>
              <button
                onClick={() => setSettingsOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X size={14} />
              </button>
            </div>

            {/* Dark mode toggle */}
            <div className="px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {darkMode ? (
                  <Moon size={15} className="text-indigo-400" />
                ) : (
                  <Sun size={15} className="text-yellow-400" />
                )}
                <span className="text-slate-200 text-sm">
                  {darkMode ? 'Tmavý režim' : 'Světlý režim'}
                </span>
              </div>
              <button
                onClick={toggleDarkMode}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                  darkMode ? 'bg-indigo-600' : 'bg-slate-500'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                    darkMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Logout */}
            <div className="px-3 pb-3">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 text-red-400 hover:text-red-300 hover:bg-slate-600 rounded-lg text-sm transition-colors"
              >
                <LogOut size={15} />
                Odhlásit se
              </button>
            </div>
          </div>
        )}

        {/* User row */}
        <button
          onClick={() => setSettingsOpen((o) => !o)}
          className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-slate-700 transition-colors text-left"
        >
          <div className="w-8 h-8 bg-indigo-500 rounded-full flex items-center justify-center flex-shrink-0">
            <span className="text-white text-xs font-bold">
              {user?.name?.charAt(0).toUpperCase() ?? 'U'}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-sm font-medium truncate">{user?.name}</p>
            <p className="text-slate-400 text-xs truncate">{user?.email}</p>
          </div>
          <ChevronRight
            size={14}
            className={`text-slate-400 transition-transform ${settingsOpen ? '-rotate-90' : ''}`}
          />
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-950 overflow-hidden">
      <CsvImportModal isOpen={csvOpen} onClose={() => setCsvOpen(false)} />

      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col w-60 bg-slate-800 flex-shrink-0">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="absolute left-0 top-0 bottom-0 w-60 bg-slate-800 z-50">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center gap-3 flex-shrink-0">
          <button
            className="md:hidden p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={20} />
          </button>

          <div className="flex-1" />

          {lastUpdate && (
            <span className="hidden sm:block text-xs text-gray-400">
              Aktualizováno: {lastUpdate}
            </span>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            loading={refreshing}
            icon={<RefreshCw size={14} />}
          >
            Aktualizovat ceny
          </Button>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
};
