import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

export const ROLE_DISPLAY_LABELS = {
  superadmin: 'Super Admin / Owner',
  manager: 'Restaurant Manager',
  accountant: 'Accountant',
  cashier: 'Cashier',
  kitchen: 'Kitchen Staff',
  inventory_manager: 'Inventory Manager',
  hr_manager: 'HR Manager',
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
