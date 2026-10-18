import React, { useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { OverviewDashboard } from './pages/OverviewDashboard';
import { ExpensesPage } from './pages/ExpensesPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { SalesImportPage } from './pages/SalesImportPage';
import { ProfitAndLossPage } from './pages/ProfitAndLossPage';
import { CashFlowPage } from './pages/CashFlowPage';
import { BankAccountsPage } from './pages/BankAccountsPage';
import { ReinvestmentPage } from './pages/ReinvestmentPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { PayablesReceivablesPage } from './pages/PayablesReceivablesPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { DatabasePage } from './pages/DatabasePage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [period, setPeriod] = useState('2026-10');

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      period={period}
      onPeriodChange={setPeriod}
    >
      {activeTab === 'overview' && (
        <OverviewDashboard period={period} onNavigateTab={setActiveTab} />
      )}
      {activeTab === 'expenses' && <ExpensesPage />}
      {activeTab === 'approvals' && <ApprovalsPage />}
      {activeTab === 'imports' && <SalesImportPage />}
      {activeTab === 'pnl' && <ProfitAndLossPage period={period} />}
      {activeTab === 'cashflow' && <CashFlowPage period={period} />}
      {activeTab === 'accounts' && <BankAccountsPage />}
      {activeTab === 'reinvestment' && <ReinvestmentPage />}
      {activeTab === 'budgets' && <BudgetsPage period={period} />}
      {activeTab === 'payables-receivables' && <PayablesReceivablesPage />}
      {activeTab === 'categories' && <CategoriesPage />}
      {activeTab === 'audit' && <AuditLogPage />}
      {activeTab === 'database' && <DatabasePage />}
      {activeTab === 'settings' && <SettingsPage />}
    </AppShell>
  );
};

export default App;
