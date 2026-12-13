import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema(
  {
    supplierCode: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true, index: true },
    contactPerson: { type: String, default: '', trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    address: { type: String, default: '', trim: true },
    suppliedCategories: { type: [String], default: [] },
    suppliedProductIds: [
      { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient' },
    ],
    totalPurchased: { type: Number, default: 0, min: 0 },
    totalPaid: { type: Number, default: 0, min: 0 },
    outstandingBalance: { type: Number, default: 0, min: 0 },
    rating: { type: Number, default: 5, min: 1, max: 5 },
    onTimeDeliveries: { type: Number, default: 0, min: 0 },
    totalDeliveries: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const supplierPaymentSchema = new mongoose.Schema(
  {
    paymentNumber: { type: String, required: true, unique: true },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: true,
      index: true,
    },
    purchaseOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PurchaseOrder',
      default: null,
    },
    amount: { type: Number, required: true, min: 0.01 },
    paymentMethod: {
      type: String,
      enum: ['cash', 'bank', 'card', 'bkash', 'nagad', 'rocket'],
      default: 'bank',
    },
    reference: { type: String, default: '' },
    paidAt: { type: Date, default: Date.now },
    notes: { type: String, default: '' },
    expenseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Expense',
      default: null,
    },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const Supplier =
  mongoose.models.Supplier || mongoose.model('Supplier', supplierSchema);

export const SupplierPayment =
  mongoose.models.SupplierPayment ||
  mongoose.model('SupplierPayment', supplierPaymentSchema);
