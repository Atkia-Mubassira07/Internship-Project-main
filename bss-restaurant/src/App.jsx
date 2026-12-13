import { useState, useEffect } from 'react';
import LoginPage from './pages/loginPage';
import SignInPage from './pages/signIn';
import DashboardLayout from './layouts/DashboardLayout';
import { NAVIGATION_ITEMS } from './data/navigation';
import DashboardPage from './pages/dashboardPage';
import EmployeesPage from './pages/EmployeesPage';
import AttendancePage from './pages/AttendancePage';
import PayrollPage from './pages/PayrollPage';
import TablesPage from './pages/TablesPage';
import FoodsPage from './pages/FoodsPage';
import RecipesPage from './pages/RecipesPage';
import InventoryPage from './pages/InventoryPage';
import SuppliersPage from './pages/SuppliersPage';
import PurchasesPage from './pages/PurchasesPage';
import NewOrderPage from './pages/NewOrderPage';
import OrdersPage from './pages/OrdersPage';
import KitchenDisplayPage from './pages/KitchenDisplayPage';
import ExpensesPage from './pages/ExpensesPage';
import FinancePage from './pages/FinancePage';
import CustomersPage from './pages/CustomersPage';
import ReportsPage from './pages/ReportsPage';
import UsersRolesPage from './pages/UsersRolesPage';
import ActivityLogPage from './pages/ActivityLogPage';
import { THEMES } from './data/loginConfig';
import { useAuth } from './context/useAuth';

export default function App() {
  const { user, loading, logout, hasPermission } = useAuth();
  const [currentTheme, setCurrentTheme] = useState('Spicy');
  const [authView, setAuthView] = useState('login');
  const [activeTab, setActiveTab] = useState('home');
  const [loginNotice, setLoginNotice] = useState('');

  // Sync scrollbar colors with the active theme
  useEffect(() => {
    const activeTheme = THEMES[currentTheme] || THEMES.Spicy;
    document.documentElement.style.setProperty('--scrollbar-thumb', activeTheme.primary);
    document.documentElement.style.setProperty('--scrollbar-thumb-hover', activeTheme.primaryHover);
    document.documentElement.style.setProperty('--scrollbar-track', activeTheme.scrollbarTrack || '#F5F5F4');
  }, [currentTheme]);

  const currentNav = NAVIGATION_ITEMS.find((item) => item.id === activeTab);
  const effectiveTab =
    user && (!currentNav || !hasPermission(...currentNav.perms))
      ? NAVIGATION_ITEMS.find((item) => hasPermission(...item.perms))?.id || activeTab
      : activeTab;

  const handleGoToLogin = (fromSignUp = false) => {
    setLoginNotice(fromSignUp ? 'Account created! Please sign in to continue.' : '');
    setAuthView('login');
  };

  const handleLoginSuccess = (loggedInUser) => {
    setLoginNotice('');
    if (loggedInUser.role === 'kitchen') {
      setActiveTab('kitchen');
    } else if (loggedInUser.role === 'cashier') {
      setActiveTab('new-order');
    } else {
      setActiveTab('home');
    }
  };

  const handleLogout = () => {
    logout();
    setActiveTab('home');
    setAuthView('login');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 text-sm font-medium text-stone-600">
        Loading BSS Restaurant Management System...
      </div>
    );
  }

  if (!user) {
    if (authView === 'signup') {
      return (
        <SignInPage
          currentTheme={currentTheme}
          onSelectTheme={setCurrentTheme}
          onSwitchToLogin={handleGoToLogin}
        />
      );
    }

    return (
      <LoginPage
        currentTheme={currentTheme}
        onSelectTheme={setCurrentTheme}
        onSwitchToSignUp={() => {
          setLoginNotice('');
          setAuthView('signup');
        }}
        onLoginSuccess={handleLoginSuccess}
        initialNotice={loginNotice}
      />
    );
  }

  return (
    <DashboardLayout
      activeTab={effectiveTab}
      onSelectTab={setActiveTab}
      onLogout={handleLogout}
      currentTheme={currentTheme}
      onSelectTheme={setCurrentTheme}
    >
      {effectiveTab === 'home' && <DashboardPage currentTheme={currentTheme} />}
      {effectiveTab === 'new-order' && <NewOrderPage currentTheme={currentTheme} />}
      {effectiveTab === 'orders' && <OrdersPage currentTheme={currentTheme} />}
      {effectiveTab === 'kitchen' && <KitchenDisplayPage currentTheme={currentTheme} />}
      {effectiveTab === 'tables' && <TablesPage currentTheme={currentTheme} />}
      {effectiveTab === 'foods' && <FoodsPage currentTheme={currentTheme} />}
      {effectiveTab === 'recipes' && <RecipesPage currentTheme={currentTheme} />}
      {effectiveTab === 'inventory' && <InventoryPage currentTheme={currentTheme} />}
      {effectiveTab === 'suppliers' && <SuppliersPage currentTheme={currentTheme} />}
      {effectiveTab === 'purchases' && <PurchasesPage currentTheme={currentTheme} />}
      {effectiveTab === 'employees' && <EmployeesPage currentTheme={currentTheme} />}
      {effectiveTab === 'attendance' && <AttendancePage currentTheme={currentTheme} />}
      {effectiveTab === 'payroll' && <PayrollPage currentTheme={currentTheme} />}
      {effectiveTab === 'expenses' && <ExpensesPage currentTheme={currentTheme} />}
      {effectiveTab === 'finance' && <FinancePage currentTheme={currentTheme} />}
      {effectiveTab === 'customers' && <CustomersPage currentTheme={currentTheme} />}
      {effectiveTab === 'reports' && <ReportsPage currentTheme={currentTheme} />}
      {effectiveTab === 'users-roles' && <UsersRolesPage currentTheme={currentTheme} />}
      {effectiveTab === 'activity' && <ActivityLogPage currentTheme={currentTheme} />}
    </DashboardLayout>
  );
}
