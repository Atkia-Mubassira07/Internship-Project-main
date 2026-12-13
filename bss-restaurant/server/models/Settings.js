import mongoose from 'mongoose';
import { DEFAULT_PAYMENT_METHODS } from '../constants/defaults.js';

const paymentMethodSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    restaurantName: { type: String, default: 'BSS Restaurant', trim: true },
    address: { type: String, default: 'Dhaka, Bangladesh', trim: true },
    phone: { type: String, default: '01700000000', trim: true },
    email: { type: String, default: 'contact@bssrestaurant.com', trim: true },
    binNumber: { type: String, default: '', trim: true },
    currencyCode: { type: String, default: 'BDT' },
    currencySymbol: { type: String, default: '৳' },
    timezone: { type: String, default: 'Asia/Dhaka' },
    vatRate: { type: Number, default: 5, min: 0, max: 100 },
    serviceChargeRate: { type: Number, default: 0, min: 0, max: 100 },
    vatInclusive: { type: Boolean, default: false },
    paymentMethods: {
      type: [paymentMethodSchema],
      default: DEFAULT_PAYMENT_METHODS,
    },
    payrollPolicy: {
      standardMonthlyDays: { type: Number, default: 26, min: 1, max: 31 },
      standardDailyHours: { type: Number, default: 8, min: 1, max: 24 },
      overtimeRateMultiplier: { type: Number, default: 1.5, min: 1, max: 5 },
      lateGraceMinutes: { type: Number, default: 15, min: 0, max: 180 },
      latePenaltyPerDay: { type: Number, default: 0, min: 0 },
      taxDeductionRate: { type: Number, default: 0, min: 0, max: 100 },
    },
    alertsConfig: {
      highExpenseThreshold: { type: Number, default: 25000, min: 0 },
      expiryWarningDays: { type: Number, default: 7, min: 1 },
      delayedOrderMinutes: { type: Number, default: 20, min: 1 },
    },
    loyaltyConfig: {
      pointsPerBdt100: { type: Number, default: 1, min: 0 },
      bdtPerPointRedeem: { type: Number, default: 5, min: 0 },
    },
  },
  { timestamps: true }
);

export const Settings =
  mongoose.models.Settings || mongoose.model('Settings', settingsSchema);
