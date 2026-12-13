export const DEFAULT_DEPARTMENTS = [
  'Administration',
  'Management',
  'Kitchen',
  'Service',
  'Cashier',
  'Cleaning',
  'Delivery',
  'Security',
];

export const DEFAULT_DESIGNATIONS = [
  { name: 'Super Admin', department: 'Administration' },
  { name: 'Restaurant Manager', department: 'Management' },
  { name: 'Head Chef', department: 'Kitchen' },
  { name: 'Sous Chef', department: 'Kitchen' },
  { name: 'Kitchen Assistant', department: 'Kitchen' },
  { name: 'Server', department: 'Service' },
  { name: 'Waiter', department: 'Service' },
  { name: 'Cashier', department: 'Cashier' },
  { name: 'Accountant', department: 'Administration' },
  { name: 'Inventory Officer', department: 'Management' },
  { name: 'Cleaner', department: 'Cleaning' },
  { name: 'Delivery Rider', department: 'Delivery' },
  { name: 'Security Guard', department: 'Security' },
];

export const INVENTORY_UNITS = ['kg', 'gram', 'litre', 'ml', 'pieces', 'pack', 'dozen', 'bottle'];

export const EXPENSE_CATEGORIES = [
  'Employee salaries',
  'Employee advances',
  'Rent',
  'Electricity',
  'Gas',
  'Water',
  'Internet',
  'Food and ingredients',
  'Transportation',
  'Maintenance',
  'Equipment purchases',
  'Cleaning supplies',
  'Marketing',
  'Packaging',
  'Delivery costs',
  'Miscellaneous expenses',
];

export const DEFAULT_PAYMENT_METHODS = [
  { key: 'cash', label: 'Cash', enabled: true },
  { key: 'card', label: 'Card (POS)', enabled: true },
  { key: 'bkash', label: 'bKash', enabled: true },
  { key: 'nagad', label: 'Nagad', enabled: true },
  { key: 'rocket', label: 'Rocket', enabled: true },
  { key: 'bank', label: 'Bank Transfer', enabled: true },
];

export const ORDER_TYPES = ['Dine-In', 'Takeaway', 'Delivery'];

export const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Prepared to Serve',
  'Served',
  'Completed',
  'Paid',
  'Cancelled',
  'Refunded',
];
