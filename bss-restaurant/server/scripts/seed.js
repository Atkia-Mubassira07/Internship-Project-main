import { pathToFileURL } from 'url';
import { env, validateEnv } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { RolePermission } from '../models/RolePermission.js';
import { Settings } from '../models/Settings.js';
import { Department, Designation } from '../models/Department.js';
import { Employee } from '../models/Employee.js';
import { Table } from '../models/Table.js';
import { FoodCategory, FoodItem } from '../models/FoodItem.js';
import { Ingredient, StockMovement } from '../models/Ingredient.js';
import { Supplier } from '../models/Supplier.js';
import { Customer } from '../models/Customer.js';
import { RecurringExpense } from '../models/Expense.js';
import { DEFAULT_ROLE_PERMISSIONS, ROLE_LABELS, ROLES } from '../constants/roles.js';
import { DEFAULT_DEPARTMENTS, DEFAULT_DESIGNATIONS } from '../constants/defaults.js';
import { recalculateFoodCostForItem } from '../services/recipeService.js';
import { nextSequence } from '../utils/sequences.js';

// Photos served from public/menu/ (bundled with the frontend build)
const DEMO_FOOD_IMAGES = {
  Pasta: '/menu/pasta.jpg',
  Pizza: '/menu/pizza.jpg',
  'Chicken Burger': '/menu/chicken-burger.jpg',
  'Barbecue Chicken': '/menu/barbecue-chicken.jpg',
  'Fish Tots': '/menu/fish-tots.jpg',
  'Chicken Rice Bowl': '/menu/chicken-rice-bowl.jpg',
  Cheesecake: '/menu/cheesecake.jpg',
  Samosa: '/menu/samosa.jpg',
};

export async function runSeed({ silent = false } = {}) {
  const log = (...args) => {
    if (!silent) console.log(...args);
  };

  // 1. Settings
  await Settings.findOneAndUpdate(
    { key: 'default' },
    { $setOnInsert: { key: 'default', restaurantName: 'BSS Restaurant' } },
    { upsert: true, new: true }
  );

  // 2. Role Permissions
  for (const role of Object.values(ROLES)) {
    await RolePermission.findOneAndUpdate(
      { role },
      {
        $setOnInsert: {
          role,
          label: ROLE_LABELS[role],
          permissions: DEFAULT_ROLE_PERMISSIONS[role],
        },
      },
      { upsert: true }
    );
  }

  // 3. Departments & Designations
  for (const deptName of DEFAULT_DEPARTMENTS) {
    await Department.findOneAndUpdate(
      { name: deptName },
      { $setOnInsert: { name: deptName } },
      { upsert: true }
    );
  }
  for (const desig of DEFAULT_DESIGNATIONS) {
    await Designation.findOneAndUpdate(
      { name: desig.name },
      {
        $setOnInsert: {
          name: desig.name,
          department: desig.department,
          canServeTables: /\b(server|waiter)\b/i.test(desig.name),
        },
      },
      { upsert: true }
    );
  }

  // 4. Default Demo Users (preserving admin@mail.com & superadmin@mail.com)
  const existingUsersCount = await User.countDocuments();
  if (existingUsersCount === 0) {
    const demoAccounts = [
      { name: 'Super Admin', email: 'superadmin@mail.com', pass: 'super1234', role: ROLES.SUPER_ADMIN },
      { name: 'Admin User', email: 'admin@mail.com', pass: 'admin1234', role: ROLES.MANAGER },
      { name: 'Farhana Accountant', email: 'accountant@mail.com', pass: 'acc1234', role: ROLES.ACCOUNTANT },
      { name: 'Rafiq Cashier', email: 'cashier@mail.com', pass: 'cash1234', role: ROLES.CASHIER },
      { name: 'Hasan Chef', email: 'kitchen@mail.com', pass: 'chef1234', role: ROLES.KITCHEN },
      { name: 'Karim Inventory', email: 'inventory@mail.com', pass: 'inv1234', role: ROLES.INVENTORY_MANAGER },
      { name: 'Sadia HR', email: 'hr@mail.com', pass: 'hr1234', role: ROLES.HR_MANAGER },
    ];
    for (const acc of demoAccounts) {
      const passwordHash = await User.hashPassword(acc.pass, 10);
      await User.create({
        name: acc.name,
        email: acc.email,
        passwordHash,
        role: acc.role,
        isActive: true,
      });
    }
    log('[Seed] Created default RBAC users.');
  }

  // 5. Preserve existing demo employees if empty
  const existingEmps = await Employee.countDocuments();
  let empDocs;
  if (existingEmps === 0) {
    empDocs = await Employee.insertMany([
      {
        legacyId: 1,
        employeeCode: 'EMP-101',
        name: 'Amina Rahman',
        gender: 'Female',
        email: 'amina.rahman@example.com',
        position: 'Restaurant Manager',
        designation: 'Restaurant Manager',
        department: 'Management',
        joinDate: '2024-03-15',
        phone: '01700000001',
        address: 'Dhanmondi, Dhaka',
        spouseName: 'N/A',
        fatherName: 'Karim Rahman',
        motherName: 'Salma Rahman',
        dob: '1992-06-12',
        nid: '1234567890',
        paymentMethod: 'bank',
        salaryStructure: { payType: 'monthly', basicSalary: 45000, houseRentAllowance: 10000, transportAllowance: 3000 },
      },
      {
        legacyId: 2,
        employeeCode: 'EMP-102',
        name: 'Hasan Ahmed',
        gender: 'Male',
        email: 'hasan.ahmed@example.com',
        position: 'Head Chef',
        designation: 'Head Chef',
        department: 'Kitchen',
        joinDate: '2023-08-01',
        phone: '01700000002',
        address: 'Mirpur, Dhaka',
        spouseName: 'N/A',
        fatherName: 'Jamal Ahmed',
        motherName: 'Rokeya Ahmed',
        dob: '1988-02-20',
        nid: '2345678901',
        paymentMethod: 'bank',
        salaryStructure: { payType: 'monthly', basicSalary: 38000, houseRentAllowance: 8000, foodAllowance: 2500 },
      },
      {
        legacyId: 3,
        employeeCode: 'EMP-103',
        name: 'Nusrat Jahan',
        gender: 'Female',
        email: 'nusrat.jahan@example.com',
        position: 'Server',
        designation: 'Server',
        department: 'Service',
        joinDate: '2025-01-10',
        phone: '01700000003',
        address: 'Uttara, Dhaka',
        spouseName: 'N/A',
        fatherName: 'Abdul Jahan',
        motherName: 'Mina Jahan',
        dob: '1998-09-04',
        nid: '3456789012',
        paymentMethod: 'bkash',
        salaryStructure: { payType: 'monthly', basicSalary: 16000, foodAllowance: 2000, transportAllowance: 1500 },
      },
      {
        legacyId: 4,
        employeeCode: 'EMP-104',
        name: 'Rafiq Islam',
        gender: 'Male',
        email: 'rafiq.islam@example.com',
        position: 'Cashier',
        designation: 'Cashier',
        department: 'Cashier',
        joinDate: '2024-11-18',
        phone: '01700000004',
        address: 'Mohammadpur, Dhaka',
        spouseName: 'N/A',
        fatherName: 'Salim Islam',
        motherName: 'Fatema Islam',
        dob: '1995-04-23',
        nid: '4567890123',
        paymentMethod: 'nagad',
        salaryStructure: { payType: 'monthly', basicSalary: 20000, transportAllowance: 2000 },
      },
      {
        legacyId: 5,
        employeeCode: 'EMP-105',
        name: 'Tania Sultana',
        gender: 'Female',
        email: 'tania.sultana@example.com',
        position: 'Server',
        designation: 'Server',
        department: 'Service',
        joinDate: '2025-06-02',
        phone: '01700000005',
        address: 'Banani, Dhaka',
        spouseName: 'N/A',
        fatherName: 'Aziz Sultana',
        motherName: 'Laila Sultana',
        dob: '2000-01-16',
        nid: '5678901234',
        paymentMethod: 'bkash',
        salaryStructure: { payType: 'monthly', basicSalary: 15500, foodAllowance: 2000 },
      },
    ]);
    log('[Seed] Created demo employees.');
  } else {
    empDocs = await Employee.find().lean();
  }

  // 6. Tables
  if ((await Table.countDocuments()) === 0) {
    const nusrat = empDocs.find((e) => e.name === 'Nusrat Jahan');
    const tania = empDocs.find((e) => e.name === 'Tania Sultana');
    await Table.insertMany([
      { legacyId: 101, tableNumber: 'T-01', name: 'Table 01', seats: 4, section: 'Main Hall', status: 'Available', assignedEmployeeId: nusrat?._id || null, assignedEmployee: nusrat?.name || 'Unassigned' },
      { legacyId: 102, tableNumber: 'T-02', name: 'Table 02', seats: 2, section: 'Main Hall', status: 'Available', assignedEmployeeId: nusrat?._id || null, assignedEmployee: nusrat?.name || 'Unassigned' },
      { legacyId: 103, tableNumber: 'T-03', name: 'Table 03', seats: 6, section: 'Main Hall', status: 'Available', assignedEmployeeId: tania?._id || null, assignedEmployee: tania?.name || 'Unassigned' },
      { legacyId: 104, tableNumber: 'T-04', name: 'Table 04', seats: 4, section: 'VIP Lounge', status: 'Available' },
      { legacyId: 105, tableNumber: 'T-05', name: 'Table 05', seats: 8, section: 'VIP Lounge', status: 'Available', assignedEmployeeId: tania?._id || null, assignedEmployee: tania?.name || 'Unassigned' },
      { legacyId: 106, tableNumber: 'P-01', name: 'Patio 01', seats: 4, section: 'Patio', status: 'Available' },
    ]);
    log('[Seed] Created demo tables.');
  }

  // 7. Suppliers & Ingredients
  let supplierDoc = await Supplier.findOne();
  if (!supplierDoc) {
    supplierDoc = await Supplier.create({
      supplierCode: 'SUP-101',
      name: 'Dhaka Fresh Agro Supplies',
      contactPerson: 'Kamrul Hasan',
      phone: '01811223344',
      email: 'orders@dhakafresh.example.com',
      address: 'Karwan Bazar, Dhaka',
      suppliedCategories: ['Meat & Poultry', 'Vegetables', 'Dairy'],
    });
  }

  let ingredientMap = new Map();
  if ((await Ingredient.countDocuments()) === 0) {
    const ings = await Ingredient.insertMany([
      { sku: 'ING-001', name: 'Chicken Breast', category: 'Meat & Poultry', unit: 'kg', currentStock: 25, minimumStock: 5, purchasePrice: 360, storageLocation: 'Cold Storage A', preferredSupplierId: supplierDoc._id },
      { sku: 'ING-002', name: 'Burger Bun', category: 'Bakery', unit: 'pieces', currentStock: 120, minimumStock: 25, purchasePrice: 18, storageLocation: 'Dry Pantry', preferredSupplierId: supplierDoc._id },
      { sku: 'ING-003', name: 'Cheddar Cheese Slice', category: 'Dairy', unit: 'pieces', currentStock: 150, minimumStock: 30, purchasePrice: 22, storageLocation: 'Chiller 1', preferredSupplierId: supplierDoc._id },
      { sku: 'ING-004', name: 'House Burger Sauce', category: 'Condiments', unit: 'litre', currentStock: 8, minimumStock: 2, purchasePrice: 450, storageLocation: 'Chiller 1', preferredSupplierId: supplierDoc._id },
      { sku: 'ING-005', name: 'Pasta Penne', category: 'Dry Goods', unit: 'kg', currentStock: 18, minimumStock: 4, purchasePrice: 240, storageLocation: 'Dry Pantry', preferredSupplierId: supplierDoc._id },
      { sku: 'ING-006', name: 'Cooking Cream', category: 'Dairy', unit: 'litre', currentStock: 10, minimumStock: 3, purchasePrice: 520, storageLocation: 'Chiller 1', preferredSupplierId: supplierDoc._id },
      { sku: 'ING-007', name: 'Pizza Dough Ball', category: 'Bakery', unit: 'pieces', currentStock: 45, minimumStock: 10, purchasePrice: 45, storageLocation: 'Cold Storage B', preferredSupplierId: supplierDoc._id },
      { sku: 'ING-008', name: 'Basmati Rice', category: 'Dry Goods', unit: 'kg', currentStock: 40, minimumStock: 10, purchasePrice: 145, storageLocation: 'Main Store', preferredSupplierId: supplierDoc._id },
    ]);
    await StockMovement.insertMany(
      ings.map((i) => ({
        ingredientId: i._id,
        type: 'stock_in',
        quantityChange: i.currentStock,
        previousStock: 0,
        newStock: i.currentStock,
        unitCost: i.purchasePrice,
        totalCost: i.currentStock * i.purchasePrice,
        reason: 'Initial inventory seed',
        referenceType: 'Seed',
        referenceId: String(i._id),
      }))
    );
    ings.forEach((i) => ingredientMap.set(i.name, i));
    log('[Seed] Created demo ingredients.');
  } else {
    const ings = await Ingredient.find().lean();
    ings.forEach((i) => ingredientMap.set(i.name, i));
  }

  // 8. Categories & Food Items with Recipes
  if ((await FoodCategory.countDocuments()) === 0) {
    await FoodCategory.insertMany([
      { name: 'Burgers & Sandwiches', sortOrder: 1 },
      { name: 'Pasta & Pizza', sortOrder: 2 },
      { name: 'Rice & Bowls', sortOrder: 3 },
      { name: 'Grills & Mains', sortOrder: 4 },
      { name: 'Appetizers', sortOrder: 5 },
      { name: 'Desserts', sortOrder: 6 },
    ]);
  }
  const categories = await FoodCategory.find().lean();
  const catMap = new Map(categories.map((c) => [c.name, c._id]));

  if ((await FoodItem.countDocuments()) === 0) {
    const chicken = ingredientMap.get('Chicken Breast');
    const bun = ingredientMap.get('Burger Bun');
    const cheese = ingredientMap.get('Cheddar Cheese Slice');
    const sauce = ingredientMap.get('House Burger Sauce');
    const pasta = ingredientMap.get('Pasta Penne');
    const cream = ingredientMap.get('Cooking Cream');
    const dough = ingredientMap.get('Pizza Dough Ball');
    const rice = ingredientMap.get('Basmati Rice');

    const demoFoods = [
      {
        legacyId: 201,
        name: 'Pasta',
        categoryId: catMap.get('Pasta & Pizza'),
        categoryName: 'Pasta & Pizza',
        description: 'Creamy house pasta with fresh herbs',
        price: 500,
        discountType: 'Percentage',
        discountValue: 50,
        discount: '50%',
        discountedPrice: 250,
        recipe: pasta && cream ? [
          { ingredientId: pasta._id, quantity: 180, unit: 'gram' },
          { ingredientId: cream._id, quantity: 100, unit: 'ml' },
        ] : [],
      },
      {
        legacyId: 202,
        name: 'Pizza',
        categoryId: catMap.get('Pasta & Pizza'),
        categoryName: 'Pasta & Pizza',
        description: 'Stone-baked pizza with garden vegetables',
        price: 600,
        discountType: 'Fixed',
        discountValue: 75,
        discount: '৳75.00',
        discountedPrice: 525,
        variants: [{ name: 'Regular (8")', priceDelta: 0 }, { name: 'Large (12")', priceDelta: 220 }],
        addOns: [{ name: 'Extra Mozzarella', price: 80 }],
        recipe: dough && cheese ? [
          { ingredientId: dough._id, quantity: 1, unit: 'pieces' },
          { ingredientId: cheese._id, quantity: 3, unit: 'pieces' },
        ] : [],
      },
      {
        legacyId: 203,
        name: 'Chicken Burger',
        categoryId: catMap.get('Burgers & Sandwiches'),
        categoryName: 'Burgers & Sandwiches',
        description: 'Grilled chicken burger with house sauce',
        price: 500,
        discountType: 'Percentage',
        discountValue: 7.5,
        discount: '7.5%',
        discountedPrice: 462.5,
        addOns: [{ name: 'Extra Cheese', price: 45 }, { name: 'Crispy Fries', price: 120 }],
        recipe: chicken && bun && cheese && sauce ? [
          { ingredientId: chicken._id, quantity: 150, unit: 'gram' },
          { ingredientId: bun._id, quantity: 1, unit: 'pieces' },
          { ingredientId: cheese._id, quantity: 1, unit: 'pieces' },
          { ingredientId: sauce._id, quantity: 20, unit: 'ml' },
        ] : [],
      },
      {
        legacyId: 204,
        name: 'Barbecue Chicken',
        categoryId: catMap.get('Grills & Mains'),
        categoryName: 'Grills & Mains',
        description: 'Smoky barbecue-glazed chicken',
        price: 450,
        discountType: 'Fixed',
        discountValue: 54,
        discount: '৳54.00',
        discountedPrice: 396,
        recipe: chicken && sauce ? [
          { ingredientId: chicken._id, quantity: 250, unit: 'gram' },
          { ingredientId: sauce._id, quantity: 30, unit: 'ml' },
        ] : [],
      },
      {
        legacyId: 205,
        name: 'Fish Tots',
        categoryId: catMap.get('Appetizers'),
        categoryName: 'Appetizers',
        description: 'Crispy fish bites with lemon dip',
        price: 450,
        discountType: 'None',
        discountValue: 0,
        discount: 'None',
        discountedPrice: 450,
      },
      {
        legacyId: 206,
        name: 'Chicken Rice Bowl',
        categoryId: catMap.get('Rice & Bowls'),
        categoryName: 'Rice & Bowls',
        description: 'Fried chicken, rice and seasonal vegetables',
        price: 560,
        discountType: 'Percentage',
        discountValue: 10,
        discount: '10%',
        discountedPrice: 504,
        recipe: chicken && rice ? [
          { ingredientId: chicken._id, quantity: 160, unit: 'gram' },
          { ingredientId: rice._id, quantity: 200, unit: 'gram' },
        ] : [],
      },
      {
        legacyId: 207,
        name: 'Cheesecake',
        categoryId: catMap.get('Desserts'),
        categoryName: 'Desserts',
        description: 'Baked cheesecake with berry compote',
        price: 190,
        discountType: 'Percentage',
        discountValue: 10,
        discount: '10%',
        discountedPrice: 171,
      },
      {
        legacyId: 208,
        name: 'Samosa',
        categoryId: catMap.get('Appetizers'),
        categoryName: 'Appetizers',
        description: 'Crisp pastry filled with spiced potato',
        price: 180,
        discountType: 'Percentage',
        discountValue: 50,
        discount: '50%',
        discountedPrice: 90,
      },
    ];

    for (const food of demoFoods) {
      food.image = DEMO_FOOD_IMAGES[food.name] || '';
    }
    const createdFoods = await FoodItem.insertMany(demoFoods);
    for (const f of createdFoods) {
      await recalculateFoodCostForItem(f._id);
    }
    log('[Seed] Created demo menu items with recipes.');
  }

  // 8b. Give demo menu items their photos (only where no image is set yet,
  //     so images uploaded from the Menu Items page are never overwritten)
  for (const [name, image] of Object.entries(DEMO_FOOD_IMAGES)) {
    await FoodItem.updateMany(
      { name, $or: [{ image: '' }, { image: null }, { image: { $exists: false } }] },
      { $set: { image } }
    );
  }

  // 9. Demo customer & recurring expense template
  if ((await Customer.countDocuments()) === 0) {
    await Customer.create({
      customerCode: 'CUST-101',
      name: 'Samira Khan',
      phone: '01711223344',
      email: 'samira@example.com',
      address: 'Gulshan 2, Dhaka',
      loyaltyPoints: 25,
    });
  }

  if ((await RecurringExpense.countDocuments()) === 0) {
    await RecurringExpense.insertMany([
      {
        title: 'Restaurant Premises Monthly Rent',
        category: 'Rent',
        description: 'Monthly commercial lease',
        amount: 85000,
        frequency: 'monthly',
        dayOfMonth: 1,
        paymentMethod: 'bank',
        vendorOrRecipient: 'Dhaka Properties Ltd.',
      },
      {
        title: 'Fiber Internet & POS Connectivity',
        category: 'Internet',
        description: 'Monthly dedicated broadband',
        amount: 3500,
        frequency: 'monthly',
        dayOfMonth: 5,
        paymentMethod: 'bkash',
        vendorOrRecipient: 'Link3 Technologies',
      },
    ]);
  }

  // Ensure sequence counters sit above any seeded codes
  const mongoose = (await import('mongoose')).default;
  const Counter = mongoose.models.Counter;
  if (Counter) {
    const syncFloors = [
      ['employee', 105],
      ['supplier', 101],
      ['customer', 101],
    ];
    for (const [key, floor] of syncFloors) {
      await Counter.findOneAndUpdate(
        { _id: key },
        { $max: { seq: floor } },
        { upsert: true }
      );
    }
  } else {
    await nextSequence('employee', 'EMP', 105);
    await nextSequence('supplier', 'SUP', 101);
    await nextSequence('customer', 'CUST', 101);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  validateEnv();
  connectDB(env.mongodbUri)
    .then(() => runSeed({ silent: false }))
    .then(() => {
      console.log('[Seed] Completed successfully.');
      return disconnectDB();
    })
    .catch((err) => {
      console.error('[Seed Failed]', err);
      process.exit(1);
    });
}
