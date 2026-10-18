import React, { useState, useEffect } from 'react';
import { 
  Zap, 
  LayoutDashboard, 
  Receipt, 
  CheckSquare, 
  FileSpreadsheet, 
  TrendingUp, 
  Banknote, 
  Building2, 
  PieChart, 
  Target, 
  ArrowLeftRight, 
  ShieldAlert, 
  Settings as SettingsIcon, 
  Menu, 
  X, 
  UserCheck, 
  Calendar,
  Layers,
  Database
} from 'lucide-react';
import { UserRole } from '../../types';
import { getActiveRole, setActiveRole } from '../../api/client';

interface AppShellProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  period: string;
  onPeriodChange: (p: string) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onTabChange,
  period,
  onPeriodChange,
  children
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentRole, setCurrentRole] = useState<UserRole>(getActiveRole());

  useEffect(() => {
    setCurrentRole(getActiveRole());
  }, []);

  const handleRoleChange = (newRole: UserRole) => {
    setActiveRole(newRole);
    setCurrentRole(newRole);
    window.location.reload(); // Refresh data with new role permissions
  };

  const navItems = [
    { id: 'overview', label: 'Overview & KPIs', icon: LayoutDashboard },
    { id: 'expenses', label: 'Expenses & Bills', icon: Receipt },
    { id: 'approvals', label: 'Approvals Queue', icon: CheckSquare, badge: 'Pending' },
    { id: 'imports', label: 'Sales & Inventory Sync', icon: FileSpreadsheet },
    { id: 'pnl', label: 'Profit & Loss', icon: TrendingUp },
    { id: 'cashflow', label: 'Cash Flow', icon: Banknote },
    { id: 'accounts', label: 'Bank & Cash Accounts', icon: Building2 },
    { id: 'reinvestment', label: 'Profit Allocation & Growth', icon: PieChart },
    { id: 'budgets', label: 'Budgets & Limits', icon: Target },
    { id: 'payables-receivables', label: 'Payables & Receivables', icon: ArrowLeftRight },
    { id: 'categories', label: 'Expense Categories', icon: Layers },
    { id: 'audit', label: 'Audit Trail', icon: ShieldAlert },
    { id: 'database', label: 'Database & Storage', icon: Database },
    { id: 'settings', label: 'Settings & Tax', icon: SettingsIcon },
  ];

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar - Desktop */}
      <aside className="hidden lg:flex flex-col w-64 bg-slate-900 border-r border-slate-800 text-slate-300">
        {/* Brand */}
        <div className="h-16 flex items-center px-6 gap-3 border-b border-slate-800 bg-slate-950">
          <div className="w-9 h-9 rounded-lg bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-400 shadow-sm">
            <Zap className="w-5 h-5 fill-sky-400 text-sky-400" />
          </div>
          <div>
            <div className="font-bold text-white tracking-wide text-base flex items-center gap-1.5">
              UpVolt <span className="text-xs px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-400 font-semibold uppercase">CFO</span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium">Finance & Ledger Ops</p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-sm shadow-sky-900/30 font-semibold'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Company Badge Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/50">
          <div className="text-xs font-semibold text-slate-200">UpVolt Technologies</div>
          <div className="text-[11px] text-slate-400">Electronic Components Hub</div>
          <div className="mt-2 flex items-center gap-1.5 text-[10px] text-emerald-400 bg-emerald-950/40 px-2 py-1 rounded border border-emerald-800/40">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            Double-Entry Ledger Verified
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Navbar */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 lg:px-8 z-10">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-md text-slate-600 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="hidden sm:flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-800">UpVolt Portal</span>
              <span className="text-slate-300">/</span>
              <span className="text-sm text-slate-500 font-medium capitalize">
                {navItems.find(i => i.id === activeTab)?.label}
              </span>
            </div>
          </div>

          {/* Controls: Period Filter & RBAC Role Switcher */}
          <div className="flex items-center gap-3">
            {/* Period Selector */}
            <div className="flex items-center bg-slate-100 rounded-lg p-1 border border-slate-200 text-xs font-medium text-slate-600">
              <Calendar className="w-3.5 h-3.5 ml-2 mr-1 text-slate-400" />
              <select
                value={period}
                onChange={(e) => onPeriodChange(e.target.value)}
                className="bg-transparent border-none text-xs font-semibold text-slate-700 focus:outline-none pr-2 py-1 cursor-pointer"
              >
                <option value="2026-10">October 2026 (Current)</option>
                <option value="2026-09">September 2026</option>
                <option value="2026-Q3">Q3 FY26 (Oct-Dec)</option>
                <option value="2026-ALL">All FY 2026-27</option>
              </select>
            </div>

            {/* Accrual & INR Badges */}
            <div className="hidden md:flex items-center gap-2">
              <span className="px-2 py-1 rounded bg-slate-100 text-slate-600 text-xs font-semibold border border-slate-200">
                Accrual Basis
              </span>
              <span className="px-2 py-1 rounded bg-sky-50 text-sky-700 text-xs font-semibold border border-sky-200">
                INR (₹)
              </span>
            </div>

            {/* Active User Role Switcher for Dynamic Testing */}
            <div className="flex items-center bg-slate-100 rounded-lg p-1 border border-slate-200 text-xs">
              <UserCheck className="w-3.5 h-3.5 ml-2 mr-1 text-sky-600" />
              <select
                value={currentRole}
                onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                className="bg-transparent border-none text-xs font-bold text-slate-800 focus:outline-none pr-2 py-1 cursor-pointer"
                title="Switch active user role to test RBAC permissions"
              >
                <option value="CFO_ADMIN">CFO / Admin</option>
                <option value="FOUNDER_MANAGEMENT">Founder / Management</option>
                <option value="FINANCE_STAFF">Finance Staff</option>
                <option value="OPERATIONS_READONLY">Operations (Read-Only)</option>
                <option value="AUDITOR">Auditor (Read-Only)</option>
              </select>
            </div>
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-slate-900 text-slate-300 p-4 border-b border-slate-800 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  onTabChange(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium ${
                  activeTab === item.id ? 'bg-sky-600 text-white' : 'hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        {/* Page Content Viewport */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-slate-50">
          {children}
        </main>
      </div>
    </div>
  );
};
