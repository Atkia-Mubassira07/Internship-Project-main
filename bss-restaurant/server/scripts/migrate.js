import { pathToFileURL } from 'url';
import { env, validateEnv } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { Employee } from '../models/Employee.js';
import { FoodItem } from '../models/FoodItem.js';
import { Order } from '../models/Order.js';
import { Table } from '../models/Table.js';
import { recalculateFoodCostForItem } from '../services/recipeService.js';
import { nextSequence } from '../utils/sequences.js';
import { runSeed } from './seed.js';

/**
 * Safe idempotent migration script:
 * - Preserves all existing MongoDB documents
 * - Backfills newly introduced schema fields (employeeCode, department, recipe costs, dueAmount)
 * - Ensures indexes and base seed references exist
 */
export async function runMigration() {
  console.log('[Migrate] Starting safe database migration...');
  await runSeed({ silent: false });

  // Backfill employees missing employeeCode or department
  const employees = await Employee.find({
    $or: [{ employeeCode: { $exists: false } }, { employeeCode: '' }],
  });
  for (const emp of employees) {
    emp.employeeCode = await nextSequence('employee', 'EMP', 100);
    emp.department = emp.department || 'Service';
    emp.designation = emp.designation || emp.position;
    await emp.save();
  }

  // Backfill tables missing tableNumber
  const tables = await Table.find({
    $or: [{ tableNumber: { $exists: false } }, { tableNumber: '' }],
  });
  for (const t of tables) {
    t.tableNumber = t.name;
    await t.save();
  }

  // Recalculate FoodItem recipe & cost fields
  const foods = await FoodItem.find();
  for (const f of foods) {
    await recalculateFoodCostForItem(f._id);
  }

  // Backfill Orders missing paymentStatus / dueAmount
  const orders = await Order.find({ paymentStatus: { $exists: false } });
  for (const o of orders) {
    o.paymentStatus = o.status === 'Paid' || o.status === 'Completed' ? 'Paid' : 'Unpaid';
    o.paidAmount = o.paymentStatus === 'Paid' ? o.totalAmount : 0;
    o.dueAmount = o.paymentStatus === 'Paid' ? 0 : o.totalAmount;
    await o.save();
  }

  console.log('[Migrate] Migration completed cleanly with all existing records preserved.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  validateEnv();
  connectDB(env.mongodbUri)
    .then(() => runMigration())
    .then(() => disconnectDB())
    .catch((err) => {
      console.error('[Migration Failed]', err);
      process.exit(1);
    });
}
